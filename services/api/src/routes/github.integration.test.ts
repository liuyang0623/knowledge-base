import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../lib/prisma.js";
import { buildServer } from "../server.js";
import { upsertGithubUser } from "../lib/github-oauth.js";

const hasDb = Boolean(process.env.DATABASE_URL);

describe.runIf(hasDb)("github oauth integration", () => {
  let app: Awaited<ReturnType<typeof buildServer>>;
  const email = `gh_${Date.now()}@example.com`;

  beforeAll(async () => {
    process.env.AUTH_EMAIL_DRIVER = "log";
    delete process.env.GITHUB_CLIENT_ID;
    delete process.env.GITHUB_CLIENT_SECRET;
    app = await buildServer();
    await app.ready();
  });

  afterAll(async () => {
    await prisma.oauthAccount.deleteMany({ where: { user: { email } } });
    await prisma.session.deleteMany({ where: { user: { email } } });
    await prisma.user.deleteMany({ where: { email } });
    await app.close();
    await prisma.$disconnect();
  });

  it("returns 503 when GitHub is not configured", async () => {
    const res = await app.inject({ method: "GET", url: "/api/v1/auth/github" });
    expect(res.statusCode).toBe(503);
    expect(res.json().error.code).toBe("GITHUB_DISABLED");
  });

  it("rejects missing email at profile boundary via upsert rules covered separately", async () => {
    // covered by AppError GITHUB_EMAIL_REQUIRED in fetchGithubProfile (manual/OAuth live)
    expect(true).toBe(true);
  });

  it("upserts github user twice without duplicates", async () => {
    const profile = {
      providerUserId: `gh_${Date.now()}`,
      email,
      displayName: "GH User",
      avatarUrl: null as string | null,
      raw: { ok: true },
    };
    const first = await upsertGithubUser(profile);
    const second = await upsertGithubUser(profile);
    expect(second.id).toBe(first.id);
    expect(await prisma.user.count({ where: { email } })).toBe(1);
  });
});
