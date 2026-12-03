import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../lib/prisma.js";
import { buildServer } from "../server.js";
import { hashPassword } from "../lib/password.js";
import { setStorageDriverForTests, type StorageDriver } from "../lib/storage.js";

const hasDb = Boolean(process.env.DATABASE_URL);

function cookieHeader(setCookie: string | string[] | undefined): string {
  const raw = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  if (!raw) return "";
  return raw.split(";")[0]!;
}

function memoryStorage(configured = true) {
  const objects = new Map<string, { size: number; type?: string }>();
  const driver: StorageDriver = {
    configured,
    ensureBucket: async () => undefined,
    presignPut: async ({ key }) => `memory://put/${encodeURIComponent(key)}`,
    presignGet: async ({ key }) => `https://storage.test/get/${encodeURIComponent(key)}`,
    headObject: async (key) => {
      const obj = objects.get(key);
      return obj ? { contentLength: obj.size, contentType: obj.type } : null;
    },
  };
  return { driver, objects };
}

const MiB = 1024 * 1024;

describe.runIf(hasDb)("profile integration", () => {
  const stamp = Date.now();
  const aEmail = `prof_a_${stamp}@example.com`;
  const bEmail = `prof_b_${stamp}@example.com`;
  const emails = [aEmail, bEmail];
  const password = "password123";
  const githubAvatar = "https://avatars.githubusercontent.com/u/1";
  let app: Awaited<ReturnType<typeof buildServer>>;
  let aCookie = "";
  let bCookie = "";
  let aId = "";
  let bId = "";
  const storage = memoryStorage();

  const inject = (
    method: "GET" | "POST" | "PATCH" | "DELETE",
    url: string,
    cookie?: string,
    payload?: Record<string, unknown>,
  ) =>
    app.inject({
      method,
      url: `/api/v1${url}`,
      headers: cookie ? { cookie } : {},
      ...(payload ? { payload } : {}),
    });

  /** presign → simulate PUT into memory storage → complete. */
  const uploadAvatar = async (
    cookie: string,
    mimeType: string,
    stored: { size: number; type?: string },
  ) => {
    const presign = await inject("POST", "/auth/me/avatar/presign", cookie, {
      mimeType,
      sizeBytes: Math.min(stored.size, 2 * MiB),
    });
    expect(presign.statusCode).toBe(201);
    const key = presign.json().key as string;
    storage.objects.set(key, stored);
    return { key, res: await inject("POST", "/auth/me/avatar/complete", cookie, { key }) };
  };

  beforeAll(async () => {
    process.env.AUTH_EMAIL_DRIVER = "log";
    setStorageDriverForTests(storage.driver);
    app = await buildServer();
    await app.ready();

    const passwordHash = await hashPassword(password);
    const mk = (email: string, displayName: string, avatarUrl: string | null) =>
      prisma.user.upsert({
        where: { email },
        create: { email, passwordHash, displayName, avatarUrl, emailVerifiedAt: new Date() },
        update: { passwordHash, displayName, avatarUrl, avatarKey: null, emailVerifiedAt: new Date() },
      });
    aId = (await mk(aEmail, "A", githubAvatar)).id;
    bId = (await mk(bEmail, "B", null)).id;

    const login = async (email: string) => {
      const res = await inject("POST", "/auth/login", undefined, { email, password });
      expect(res.statusCode).toBe(200);
      return cookieHeader(res.headers["set-cookie"]);
    };
    aCookie = await login(aEmail);
    bCookie = await login(bEmail);
  });

  afterAll(async () => {
    setStorageDriverForTests(null);
    await prisma.session.deleteMany({ where: { user: { email: { in: emails } } } });
    await prisma.user.deleteMany({ where: { email: { in: emails } } });
    await app.close();
    await prisma.$disconnect();
  });

  it("requires login for every endpoint", async () => {
    const calls = [
      inject("PATCH", "/auth/me", undefined, { displayName: "x" }),
      inject("POST", "/auth/me/avatar/presign", undefined, { mimeType: "image/png", sizeBytes: 10 }),
      inject("POST", "/auth/me/avatar/complete", undefined, { key: "x" }),
      inject("DELETE", "/auth/me/avatar"),
      inject("GET", `/users/${aId}/avatar`),
    ];
    for (const res of await Promise.all(calls)) expect(res.statusCode).toBe(401);
  });

  it("renames with trimming; rejects blank, too long and extra fields", async () => {
    const ok = await inject("PATCH", "/auth/me", aCookie, { displayName: "  新昵称  " });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().user.displayName).toBe("新昵称");
    expect((await inject("GET", "/auth/me", aCookie)).json().user.displayName).toBe("新昵称");

    for (const payload of [
      { displayName: "   " },
      { displayName: "x".repeat(65) },
      { displayName: "ok", email: "evil@example.com" },
    ]) {
      const res = await inject("PATCH", "/auth/me", aCookie, payload);
      expect(res.statusCode).toBe(400);
    }
    const me = (await inject("GET", "/auth/me", aCookie)).json().user;
    expect(me.displayName).toBe("新昵称");
    expect(me.email).toBe(aEmail);
  });

  it("presign rejects GIF, SVG and oversize", async () => {
    for (const payload of [
      { mimeType: "image/gif", sizeBytes: 100 },
      { mimeType: "image/svg+xml", sizeBytes: 100 },
      { mimeType: "image/png", sizeBytes: 2 * MiB + 1 },
    ]) {
      const res = await inject("POST", "/auth/me/avatar/presign", aCookie, payload);
      expect(res.statusCode).toBe(400);
    }
    const ok = await inject("POST", "/auth/me/avatar/presign", aCookie, {
      mimeType: "image/webp",
      sizeBytes: 100,
    });
    expect(ok.statusCode).toBe(201);
    expect(ok.json().key).toMatch(new RegExp(`^users/${aId}/avatar/[0-9a-f-]{36}\\.webp$`));
  });

  it("complete rejects foreign key, missing object, real oversize and wrong type", async () => {
    // B's presigned key claimed by A
    const bPresign = await inject("POST", "/auth/me/avatar/presign", bCookie, {
      mimeType: "image/png",
      sizeBytes: 100,
    });
    const bKey = bPresign.json().key as string;
    storage.objects.set(bKey, { size: 100, type: "image/png" });
    const foreign = await inject("POST", "/auth/me/avatar/complete", aCookie, { key: bKey });
    expect(foreign.statusCode).toBe(400);
    expect(foreign.json().error.code).toBe("INVALID_KEY");

    const arbitrary = await inject("POST", "/auth/me/avatar/complete", aCookie, {
      key: `spaces/${aId}/whatever.png`,
    });
    expect(arbitrary.json().error.code).toBe("INVALID_KEY");

    const missingPresign = await inject("POST", "/auth/me/avatar/presign", aCookie, {
      mimeType: "image/png",
      sizeBytes: 100,
    });
    const missing = await inject("POST", "/auth/me/avatar/complete", aCookie, {
      key: missingPresign.json().key,
    });
    expect(missing.json().error.code).toBe("UPLOAD_INCOMPLETE");

    const big = await uploadAvatar(aCookie, "image/png", { size: 3 * MiB, type: "image/png" });
    expect(big.res.json().error.code).toBe("FILE_TOO_LARGE");

    const wrongType = await uploadAvatar(aCookie, "image/png", { size: 100, type: "image/svg+xml" });
    expect(wrongType.res.json().error.code).toBe("MIME_MISMATCH");

    const noType = await uploadAvatar(aCookie, "image/png", { size: 100 });
    expect(noType.res.json().error.code).toBe("MIME_MISMATCH");

    // Avatar unchanged by any failure: still the GitHub one.
    expect((await inject("GET", "/auth/me", aCookie)).json().user.avatarUrl).toBe(githubAvatar);
  });

  it("upload sets a new avatar URL; remove falls back to GitHub; serve redirects", async () => {
    const first = await uploadAvatar(aCookie, "image/png", { size: MiB, type: "image/png" });
    expect(first.res.statusCode).toBe(200);
    const firstUrl = first.res.json().user.avatarUrl as string;
    expect(firstUrl).toMatch(new RegExp(`^/api/v1/users/${aId}/avatar\\?v=`));
    expect((await inject("GET", "/auth/me", aCookie)).json().user.avatarUrl).toBe(firstUrl);

    const second = await uploadAvatar(aCookie, "image/jpeg", { size: 100, type: "image/jpeg" });
    const secondUrl = second.res.json().user.avatarUrl as string;
    expect(secondUrl).not.toBe(firstUrl);

    // Another logged-in user can fetch it; redirect to the signed URL with private caching.
    const served = await inject("GET", `/users/${aId}/avatar`, bCookie);
    expect(served.statusCode).toBe(302);
    expect(served.headers.location).toBe(
      `https://storage.test/get/${encodeURIComponent(second.key)}`,
    );
    expect(String(served.headers["cache-control"])).toMatch(/^private, max-age=\d+$/);

    expect((await inject("GET", `/users/${bId}/avatar`, aCookie)).statusCode).toBe(404);
    expect((await inject("GET", "/users/not-a-uuid/avatar", aCookie)).statusCode).toBe(404);

    const removed = await inject("DELETE", "/auth/me/avatar", aCookie);
    expect(removed.statusCode).toBe(200);
    expect(removed.json().user.avatarUrl).toBe(githubAvatar);
    expect((await inject("GET", `/users/${aId}/avatar`, bCookie)).statusCode).toBe(404);
    // Idempotent; user without GitHub avatar falls back to null.
    expect((await inject("DELETE", "/auth/me/avatar", aCookie)).statusCode).toBe(200);
    expect((await inject("DELETE", "/auth/me/avatar", bCookie)).json().user.avatarUrl).toBeNull();
  });

  it("returns 503 when storage is not configured", async () => {
    setStorageDriverForTests(memoryStorage(false).driver);
    try {
      const res = await inject("POST", "/auth/me/avatar/presign", aCookie, {
        mimeType: "image/png",
        sizeBytes: 100,
      });
      expect(res.statusCode).toBe(503);
      // Rename still works without storage.
      expect(
        (await inject("PATCH", "/auth/me", aCookie, { displayName: "仍可改名" })).statusCode,
      ).toBe(200);
    } finally {
      setStorageDriverForTests(storage.driver);
    }
  });
});
