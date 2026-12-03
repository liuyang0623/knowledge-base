import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { config } from "./config.js";
import { AppError } from "./errors.js";
import { prisma } from "./prisma.js";
import { toPublicUser } from "./public-user.js";

type GithubUser = {
  id: number;
  login: string;
  name: string | null;
  avatar_url: string | null;
  email: string | null;
};

type GithubEmail = {
  email: string;
  primary: boolean;
  verified: boolean;
};

function signState(nonce: string, exp: number): string {
  const payload = `${nonce}.${exp}`;
  const sig = createHmac("sha256", config.sessionSecret).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function createOAuthState(): string {
  const nonce = cryptoRandom(16);
  const exp = Date.now() + 10 * 60 * 1000;
  return signState(nonce, exp);
}

export function verifyOAuthState(state: string | undefined): boolean {
  if (!state) return false;
  const parts = state.split(".");
  if (parts.length !== 3) return false;
  const [nonce, expStr] = parts;
  const exp = Number(expStr);
  if (!nonce || !Number.isFinite(exp) || exp < Date.now()) return false;
  const expected = signState(nonce, exp);
  const a = Buffer.from(expected);
  const b = Buffer.from(state);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function cryptoRandom(bytes: number): string {
  return randomBytes(bytes).toString("base64url");
}

export function githubAuthorizeUrl(state: string): string {
  if (!config.github.enabled) {
    throw new AppError("GITHUB_DISABLED", "GitHub OAuth is not configured", 503);
  }
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", config.github.clientId);
  url.searchParams.set("redirect_uri", config.github.callbackUrl);
  url.searchParams.set("scope", "read:user user:email");
  url.searchParams.set("state", state);
  return url.toString();
}

export type GithubProfile = {
  providerUserId: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  raw: unknown;
};

export async function fetchGithubProfile(code: string): Promise<GithubProfile> {
  if (!config.github.enabled) {
    throw new AppError("GITHUB_DISABLED", "GitHub OAuth is not configured", 503);
  }

  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: config.github.clientId,
      client_secret: config.github.clientSecret,
      code,
      redirect_uri: config.github.callbackUrl,
    }),
  });
  const tokenJson = (await tokenRes.json()) as { access_token?: string; error?: string };
  if (!tokenJson.access_token) {
    throw new AppError("GITHUB_OAUTH_FAILED", tokenJson.error ?? "Failed to obtain GitHub token", 400);
  }

  const headers = {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${tokenJson.access_token}`,
    "User-Agent": "knowledge-base",
  };

  const userRes = await fetch("https://api.github.com/user", { headers });
  if (!userRes.ok) {
    throw new AppError("GITHUB_OAUTH_FAILED", "Failed to fetch GitHub user", 400);
  }
  const ghUser = (await userRes.json()) as GithubUser;

  const emailRes = await fetch("https://api.github.com/user/emails", { headers });
  let emails: GithubEmail[] = [];
  if (emailRes.ok) {
    emails = (await emailRes.json()) as GithubEmail[];
  }

  const verifiedPrimary =
    emails.find((e) => e.primary && e.verified)?.email ??
    emails.find((e) => e.verified)?.email ??
    (ghUser.email || null);

  if (!verifiedPrimary) {
    throw new AppError(
      "GITHUB_EMAIL_REQUIRED",
      "GitHub account has no verified email. Make an email public or grant user:email.",
      400,
    );
  }

  return {
    providerUserId: String(ghUser.id),
    email: verifiedPrimary.toLowerCase(),
    displayName: ghUser.name?.trim() || ghUser.login,
    avatarUrl: ghUser.avatar_url,
    raw: { user: ghUser, emails },
  };
}

export async function upsertGithubUser(profile: GithubProfile) {
  const existingOauth = await prisma.oauthAccount.findUnique({
    where: {
      provider_providerUserId: {
        provider: "github",
        providerUserId: profile.providerUserId,
      },
    },
    include: { user: true },
  });
  if (existingOauth) {
    return existingOauth.user;
  }

  const byEmail = await prisma.user.findUnique({ where: { email: profile.email } });
  if (byEmail) {
    await prisma.oauthAccount.create({
      data: {
        provider: "github",
        providerUserId: profile.providerUserId,
        userId: byEmail.id,
        rawProfile: profile.raw as object,
      },
    });
    if (!byEmail.emailVerifiedAt) {
      return prisma.user.update({
        where: { id: byEmail.id },
        data: {
          emailVerifiedAt: new Date(),
          avatarUrl: byEmail.avatarUrl ?? profile.avatarUrl,
        },
      });
    }
    return byEmail;
  }

  return prisma.user.create({
    data: {
      email: profile.email,
      displayName: profile.displayName,
      avatarUrl: profile.avatarUrl,
      emailVerifiedAt: new Date(),
      passwordHash: null,
      oauthAccounts: {
        create: {
          provider: "github",
          providerUserId: profile.providerUserId,
          rawProfile: profile.raw as object,
        },
      },
    },
  });
}

export { toPublicUser };
