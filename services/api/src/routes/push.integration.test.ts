import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../lib/prisma.js";
import { buildServer } from "../server.js";
import { hashPassword } from "../lib/password.js";

const hasDb = Boolean(process.env.DATABASE_URL);

function cookieHeader(setCookie: string | string[] | undefined): string {
  const raw = Array.isArray(setCookie) ? setCookie[0] : setCookie;
  if (!raw) return "";
  return raw.split(";")[0]!;
}

async function ensureUser(email: string, password: string, displayName: string) {
  const passwordHash = await hashPassword(password);
  return prisma.user.upsert({
    where: { email },
    create: { email, passwordHash, displayName, emailVerifiedAt: new Date() },
    update: { passwordHash, displayName, emailVerifiedAt: new Date() },
  });
}

const KEYS = {
  p256dh: "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U",
  auth: "tBHItJI5svbpez7KI4CCXg",
};

function subscription(token: string) {
  return { platform: "web", provider: "webpush", token, keys: KEYS };
}

describe.runIf(hasDb)("push devices integration (T-110)", () => {
  const stamp = Date.now();
  const emailA = `push_a_${stamp}@example.com`;
  const emailB = `push_b_${stamp}@example.com`;
  const password = "password123";
  const tokenA = `https://fcm.googleapis.com/fcm/send/a-${stamp}`;
  const tokenShared = `https://updates.push.services.mozilla.com/wpush/v2/s-${stamp}`;
  let app: Awaited<ReturnType<typeof buildServer>>;
  let cookieA = "";
  let cookieB = "";
  let deviceAId = "";
  const savedEnv = {
    pub: process.env.VAPID_PUBLIC_KEY,
    priv: process.env.VAPID_PRIVATE_KEY,
  };

  const login = async (email: string) => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/auth/login",
      payload: { email, password },
    });
    expect(res.statusCode).toBe(200);
    return cookieHeader(res.headers["set-cookie"]);
  };

  beforeAll(async () => {
    process.env.AUTH_EMAIL_DRIVER = "log";
    process.env.NOTIFICATION_EMAIL_DISABLED = "1";
    app = await buildServer();
    await app.ready();
    await ensureUser(emailA, password, "Push A");
    await ensureUser(emailB, password, "Push B");
    cookieA = await login(emailA);
    cookieB = await login(emailB);
  });

  afterAll(async () => {
    process.env.VAPID_PUBLIC_KEY = savedEnv.pub;
    process.env.VAPID_PRIVATE_KEY = savedEnv.priv;
    if (savedEnv.pub === undefined) delete process.env.VAPID_PUBLIC_KEY;
    if (savedEnv.priv === undefined) delete process.env.VAPID_PRIVATE_KEY;
    const where = { user: { email: { in: [emailA, emailB] } } };
    await prisma.pushDevice.deleteMany({ where });
    await prisma.session.deleteMany({ where });
    await prisma.user.deleteMany({ where: { email: { in: [emailA, emailB] } } });
    await app.close();
    await prisma.$disconnect();
  });

  it("config requires login", async () => {
    const res = await app.inject({ method: "GET", url: "/api/v1/push/config" });
    expect(res.statusCode).toBe(401);
  });

  it("config is null when VAPID is not configured", async () => {
    delete process.env.VAPID_PUBLIC_KEY;
    delete process.env.VAPID_PRIVATE_KEY;
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/push/config",
      headers: { cookie: cookieA },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ webPush: null });
  });

  it("config returns only the public key when configured", async () => {
    process.env.VAPID_PUBLIC_KEY = "test-public-key";
    process.env.VAPID_PRIVATE_KEY = "test-private-key";
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/push/config",
      headers: { cookie: cookieA },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ webPush: { vapidPublicKey: "test-public-key" } });
    expect(res.body).not.toContain("test-private-key");
  });

  it("register requires login", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/push/devices",
      payload: subscription(tokenA),
    });
    expect(res.statusCode).toBe(401);
  });

  it("registers a valid subscription without echoing token or keys", async () => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/push/devices",
      headers: { cookie: cookieA },
      payload: subscription(tokenA),
    });
    expect(res.statusCode).toBe(201);
    const device = res.json().device;
    deviceAId = device.id;
    expect(device.platform).toBe("web");
    expect(device.disabled).toBe(false);
    expect(device).not.toHaveProperty("token");
    expect(device).not.toHaveProperty("keys");
    expect(res.body).not.toContain(tokenA);

    // Same subscription again is an update, not a duplicate.
    const again = await app.inject({
      method: "POST",
      url: "/api/v1/push/devices",
      headers: { cookie: cookieA },
      payload: subscription(tokenA),
    });
    expect(again.statusCode).toBe(201);
    expect(again.json().device.id).toBe(deviceAId);
  });

  it("rejects http and non-allowlisted endpoints", async () => {
    for (const token of [
      "http://fcm.googleapis.com/fcm/send/x",
      "https://evil.example.com/push",
      "https://127.0.0.1/push",
      "https://fcm.googleapis.com:8443/fcm/send/x",
      "https://user:pw@fcm.googleapis.com/fcm/send/x",
    ]) {
      const res = await app.inject({
        method: "POST",
        url: "/api/v1/push/devices",
        headers: { cookie: cookieA },
        payload: subscription(token),
      });
      expect(res.statusCode, token).toBe(400);
    }
    const count = await prisma.pushDevice.count({ where: { user: { email: emailA } } });
    expect(count).toBe(1);
  });

  it("list omits token and keys", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/push/devices",
      headers: { cookie: cookieA },
    });
    expect(res.statusCode).toBe(200);
    const devices = res.json().devices as Array<Record<string, unknown>>;
    expect(devices.map((d) => d.id)).toEqual([deviceAId]);
    expect(devices[0]!.currentSession).toBe(true);
    expect(devices[0]).not.toHaveProperty("token");
    expect(devices[0]).not.toHaveProperty("keys");
    expect(res.body).not.toContain(tokenA);
    expect(res.body).not.toContain(KEYS.auth);

    // Another login session of the same user (e.g. after the old one expired) sees the
    // device as not bound to it, so the settings page offers to re-register.
    const otherSession = await login(emailA);
    const other = await app.inject({
      method: "GET",
      url: "/api/v1/push/devices",
      headers: { cookie: otherSession },
    });
    expect(other.json().devices[0].currentSession).toBe(false);
  });

  it("same subscription from another account re-binds the device", async () => {
    const a = await app.inject({
      method: "POST",
      url: "/api/v1/push/devices",
      headers: { cookie: cookieA },
      payload: subscription(tokenShared),
    });
    expect(a.statusCode).toBe(201);
    const sharedId = a.json().device.id;

    const b = await app.inject({
      method: "POST",
      url: "/api/v1/push/devices",
      headers: { cookie: cookieB },
      payload: subscription(tokenShared),
    });
    expect(b.statusCode).toBe(201);
    expect(b.json().device.id).toBe(sharedId);

    const listA = await app.inject({
      method: "GET",
      url: "/api/v1/push/devices",
      headers: { cookie: cookieA },
    });
    expect(listA.json().devices.map((d: { id: string }) => d.id)).not.toContain(sharedId);
    const listB = await app.inject({
      method: "GET",
      url: "/api/v1/push/devices",
      headers: { cookie: cookieB },
    });
    expect(listB.json().devices.map((d: { id: string }) => d.id)).toContain(sharedId);
  });

  it("deleting another user's or a missing device returns 404", async () => {
    const other = await app.inject({
      method: "DELETE",
      url: `/api/v1/push/devices/${deviceAId}`,
      headers: { cookie: cookieB },
    });
    expect(other.statusCode).toBe(404);
    const missing = await app.inject({
      method: "DELETE",
      url: "/api/v1/push/devices/00000000-0000-4000-8000-000000000000",
      headers: { cookie: cookieB },
    });
    expect(missing.statusCode).toBe(404);
    const malformed = await app.inject({
      method: "DELETE",
      url: "/api/v1/push/devices/not-a-uuid",
      headers: { cookie: cookieB },
    });
    expect(malformed.statusCode).toBe(404);
    expect(await prisma.pushDevice.count({ where: { id: deviceAId } })).toBe(1);

    const own = await app.inject({
      method: "DELETE",
      url: `/api/v1/push/devices/${deviceAId}`,
      headers: { cookie: cookieA },
    });
    expect(own.statusCode).toBe(204);
    expect(await prisma.pushDevice.count({ where: { id: deviceAId } })).toBe(0);
  });

  it("logout removes the devices bound to that session", async () => {
    const cookie = await login(emailA);
    const token = `https://web.push.apple.com/logout-${stamp}`;
    const reg = await app.inject({
      method: "POST",
      url: "/api/v1/push/devices",
      headers: { cookie },
      payload: subscription(token),
    });
    expect(reg.statusCode).toBe(201);
    const id = reg.json().device.id;

    const out = await app.inject({
      method: "POST",
      url: "/api/v1/auth/logout",
      headers: { cookie },
    });
    expect(out.statusCode).toBe(204);
    expect(await prisma.pushDevice.count({ where: { id } })).toBe(0);
  });
});
