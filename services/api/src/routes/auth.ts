import type { FastifyPluginAsync } from "fastify";
import {
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  verifyEmailSchema,
} from "@kb/shared";
import { prisma } from "../lib/prisma.js";
import { hashPassword, verifyPassword } from "../lib/password.js";
import {
  clearSessionCookie,
  createSession,
  destroySessionByToken,
  requireUser,
  resolveUserFromRequest,
  setSessionCookie,
} from "../lib/session.js";
import { consumeRegistrationCode, issueRegistrationCode } from "../lib/verification.js";
import { AppError, errorBody } from "../lib/errors.js";
import { toPublicUser } from "../lib/public-user.js";
import { config } from "../lib/config.js";
import {
  createOAuthState,
  fetchGithubProfile,
  githubAuthorizeUrl,
  upsertGithubUser,
  verifyOAuthState,
} from "../lib/github-oauth.js";

function sendAppError(
  reply: { status: (code: number) => { send: (body: unknown) => unknown } },
  err: unknown,
) {
  if (err instanceof AppError) {
    return reply.status(err.statusCode).send(errorBody(err.code, err.message));
  }
  throw err;
}

export const authRoutes: FastifyPluginAsync = async (app) => {
  app.post("/auth/register", async (request, reply) => {
    try {
      const body = registerSchema.parse(request.body);
      const email = body.email.trim().toLowerCase();
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing?.emailVerifiedAt) {
        throw new AppError("EMAIL_TAKEN", "Email is already registered", 409);
      }

      const passwordHash = await hashPassword(body.password);
      if (existing) {
        await prisma.user.update({
          where: { id: existing.id },
          data: {
            passwordHash,
            displayName: body.displayName,
            emailVerifiedAt: null,
          },
        });
      } else {
        await prisma.user.create({
          data: {
            email,
            passwordHash,
            displayName: body.displayName,
          },
        });
      }

      await issueRegistrationCode(email);
      return reply.status(201).send({ ok: true, email });
    } catch (err) {
      return sendAppError(reply, err);
    }
  });

  app.post("/auth/verify-email", async (request, reply) => {
    try {
      const body = verifyEmailSchema.parse(request.body);
      const email = body.email.trim().toLowerCase();
      await consumeRegistrationCode(email, body.code);

      const user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        throw new AppError("USER_NOT_FOUND", "User not found", 404);
      }

      const verified = await prisma.user.update({
        where: { id: user.id },
        data: { emailVerifiedAt: new Date() },
      });

      const token = await createSession(verified.id);
      setSessionCookie(reply, token);
      return { user: toPublicUser(verified) };
    } catch (err) {
      return sendAppError(reply, err);
    }
  });

  app.post("/auth/resend-verification", async (request, reply) => {
    try {
      const body = resendVerificationSchema.parse(request.body);
      const email = body.email.trim().toLowerCase();
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        throw new AppError("USER_NOT_FOUND", "User not found", 404);
      }
      if (user.emailVerifiedAt) {
        throw new AppError("ALREADY_VERIFIED", "Email already verified", 400);
      }
      await issueRegistrationCode(email);
      return { ok: true };
    } catch (err) {
      return sendAppError(reply, err);
    }
  });

  app.post("/auth/login", async (request, reply) => {
    try {
      const body = loginSchema.parse(request.body);
      const email = body.email.trim().toLowerCase();
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user?.passwordHash) {
        throw new AppError("INVALID_CREDENTIALS", "Invalid email or password", 401);
      }
      if (!user.emailVerifiedAt) {
        throw new AppError("EMAIL_NOT_VERIFIED", "Email verification required", 403);
      }
      const ok = await verifyPassword(user.passwordHash, body.password);
      if (!ok) {
        throw new AppError("INVALID_CREDENTIALS", "Invalid email or password", 401);
      }
      const token = await createSession(user.id);
      setSessionCookie(reply, token);
      return { user: toPublicUser(user) };
    } catch (err) {
      return sendAppError(reply, err);
    }
  });

  app.post("/auth/logout", async (request, reply) => {
    const token = request.cookies[config.sessionCookieName];
    await destroySessionByToken(token);
    clearSessionCookie(reply);
    return reply.status(204).send();
  });

  app.get("/auth/me", async (request, reply) => {
    try {
      const user = await requireUser(request);
      return { user: toPublicUser(user) };
    } catch (err) {
      return sendAppError(reply, err);
    }
  });

  app.get("/auth/github", async (_request, reply) => {
    try {
      if (!config.github.enabled) {
        throw new AppError("GITHUB_DISABLED", "GitHub OAuth is not configured", 503);
      }
      const state = createOAuthState();
      reply.setCookie("kb_oauth_state", state, {
        path: "/",
        httpOnly: true,
        sameSite: "lax",
        secure: config.cookieSecure,
        maxAge: 600,
      });
      return reply.redirect(githubAuthorizeUrl(state));
    } catch (err) {
      return sendAppError(reply, err);
    }
  });

  app.get("/auth/github/callback", async (request, reply) => {
    try {
      const query = request.query as { code?: string; state?: string; error?: string };
      if (query.error) {
        return reply.redirect(`${config.webOrigin}/login?error=github_denied`);
      }
      const cookieState = request.cookies.kb_oauth_state;
      if (!verifyOAuthState(query.state) || !cookieState || cookieState !== query.state) {
        throw new AppError("INVALID_OAUTH_STATE", "Invalid OAuth state", 400);
      }
      if (!query.code) {
        throw new AppError("GITHUB_OAUTH_FAILED", "Missing OAuth code", 400);
      }

      const profile = await fetchGithubProfile(query.code);
      const user = await upsertGithubUser(profile);
      const token = await createSession(user.id);
      setSessionCookie(reply, token);
      reply.clearCookie("kb_oauth_state", { path: "/" });
      return reply.redirect(`${config.webOrigin}/auth/callback`);
    } catch (err) {
      if (err instanceof AppError) {
        const code = encodeURIComponent(err.code);
        return reply.redirect(`${config.webOrigin}/login?error=${code}`);
      }
      request.log.error(err);
      return reply.redirect(`${config.webOrigin}/login?error=github_failed`);
    }
  });

  // Expose for tests / future middleware
  app.decorate("resolveUserFromRequest", resolveUserFromRequest);
};
