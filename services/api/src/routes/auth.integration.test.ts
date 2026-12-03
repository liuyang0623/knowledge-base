import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../lib/prisma.js";
import { buildServer } from "../server.js";
import { sha256 } from "../lib/crypto.js";

const hasDb = Boolean(process.env.DATABASE_URL);

describe.runIf(hasDb)("auth integration", () => {
  const email = `user_${Date.now()}@example.com`;
  const password = "password123";
  let app: Awaited<ReturnType<typeof buildServer>>;
  let cookie = "";

  beforeAll(async () => {
    process.env.AUTH_EMAIL_DRIVER = "log";
    app = await buildServer();
    await app.ready();
  });

  afterAll(async () => {
    await prisma.emailVerificationChallenge.deleteMany({ where: { email } });
    await prisma.session.deleteMany({
      where: { user: { email } },
    });
    await prisma.user.deleteMany({ where: { email } });
    await app.close();
    await prisma.$disconnect();
  });

  it("register → verify → me → logout → me 401; unverified cannot login", async () => {
    const reg = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      payload: { email, password, displayName: "Test User" },
    });
    expect(reg.statusCode).toBe(201);

    const loginBeforeVerify = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email, password },
    });
    expect(loginBeforeVerify.statusCode).toBe(403);
    expect(loginBeforeVerify.json().error.code).toBe("EMAIL_NOT_VERIFIED");

    const challenge = await prisma.emailVerificationChallenge.findFirst({
      where: { email, consumedAt: null },
      orderBy: { createdAt: "desc" },
    });
    expect(challenge).toBeTruthy();

    // Brute recover code is impossible from hash; plant a known code for test.
    const code = "654321";
    await prisma.emailVerificationChallenge.update({
      where: { id: challenge!.id },
      data: { codeHash: sha256(code) },
    });

    const verify = await app.inject({
      method: "POST",
      url: "/api/v1/auth/verify-email",
      payload: { email, code },
    });
    expect(verify.statusCode).toBe(200);
    const setCookie = verify.headers["set-cookie"];
    expect(setCookie).toBeTruthy();
    cookie = Array.isArray(setCookie) ? setCookie[0]! : setCookie!;
    expect(cookie).toContain("kb_session=");
    expect(cookie.toLowerCase()).toContain("httponly");
    expect(cookie.toLowerCase()).toMatch(/samesite=lax/);

    const me = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: { cookie: cookie.split(";")[0]! },
    });
    expect(me.statusCode).toBe(200);
    expect(me.json().user.email).toBe(email);

    const logout = await app.inject({
      method: "POST",
      url: "/api/v1/auth/logout",
      headers: { cookie: cookie.split(";")[0]! },
    });
    expect(logout.statusCode).toBe(204);

    const meAfter = await app.inject({
      method: "GET",
      url: "/api/v1/auth/me",
      headers: { cookie: cookie.split(";")[0]! },
    });
    expect(meAfter.statusCode).toBe(401);

    const login = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email, password },
    });
    expect(login.statusCode).toBe(200);
  });
});
