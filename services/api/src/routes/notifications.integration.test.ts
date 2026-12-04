import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../lib/prisma.js";
import { buildServer } from "../server.js";
import { hashPassword } from "../lib/password.js";
import { createNotification } from "../lib/notifications.js";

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
    create: {
      email,
      passwordHash,
      displayName,
      emailVerifiedAt: new Date(),
    },
    update: {
      passwordHash,
      displayName,
      emailVerifiedAt: new Date(),
    },
  });
}

describe.runIf(hasDb)("notifications integration", () => {
  const stamp = Date.now();
  const userAEmail = `ntf_a_${stamp}@example.com`;
  const userBEmail = `ntf_b_${stamp}@example.com`;
  const password = "password123";
  let app: Awaited<ReturnType<typeof buildServer>>;
  let cookieA = "";
  let userAId = "";
  let userBId = "";
  let n1Id = "";
  let n2Id = "";
  let bOnlyId = "";

  beforeAll(async () => {
    process.env.AUTH_EMAIL_DRIVER = "log";
    process.env.NOTIFICATION_EMAIL_DISABLED = "1";
    app = await buildServer();
    await app.ready();

    const userA = await ensureUser(userAEmail, password, "User A");
    const userB = await ensureUser(userBEmail, password, "User B");
    userAId = userA.id;
    userBId = userB.id;

    const login = async (email: string) => {
      const res = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        payload: { email, password },
      });
      expect(res.statusCode).toBe(200);
      return cookieHeader(res.headers["set-cookie"]);
    };

    cookieA = await login(userAEmail);
    // Ensure B can log in (session for cleanup path); notifications are created via service.
    await login(userBEmail);

    const spaceId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const pageId = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

    const n1 = await createNotification({
      userId: userAId,
      type: "mention",
      title: "A mentioned",
      body: "hello",
      payload: { spaceId, pageId },
    });
    // slight ordering: create second after first
    const n2 = await createNotification({
      userId: userAId,
      type: "system",
      title: "A system",
    });
    const bOnly = await createNotification({
      userId: userBId,
      type: "comment_reply",
      title: "B only",
    });
    n1Id = n1.id;
    n2Id = n2.id;
    bOnlyId = bOnly.id;
  });

  afterAll(async () => {
    const ids = [userAId, userBId].filter(Boolean);
    await prisma.notification.deleteMany({
      where: { userId: { in: ids } },
    });
    await prisma.notificationPreference.deleteMany({
      where: { userId: { in: ids } },
    });
    await prisma.session.deleteMany({
      where: { user: { email: { in: [userAEmail, userBEmail] } } },
    });
    await prisma.user.deleteMany({
      where: { email: { in: [userAEmail, userBEmail] } },
    });
    await app.close();
    await prisma.$disconnect();
  });

  it("unauthenticated list returns 401", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/notifications",
    });
    expect(res.statusCode).toBe(401);
  });

  it("lists own notifications newest first with payload", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/notifications",
      headers: { cookie: cookieA },
    });
    expect(res.statusCode).toBe(200);
    const list = res.json().notifications as Array<{
      id: string;
      title: string;
      payload: Record<string, unknown>;
    }>;
    const ids = list.map((n) => n.id);
    expect(ids).toContain(n1Id);
    expect(ids).toContain(n2Id);
    expect(ids).not.toContain(bOnlyId);
    expect(ids.indexOf(n2Id)).toBeLessThan(ids.indexOf(n1Id));
    const mention = list.find((n) => n.id === n1Id)!;
    expect(mention.payload.pageId).toBe(
      "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    );
  });

  it("unread count reflects unread rows", async () => {
    const res = await app.inject({
      method: "GET",
      url: "/api/v1/notifications/unread-count",
      headers: { cookie: cookieA },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json().count).toBeGreaterThanOrEqual(2);
  });

  it("mark one read is idempotent; others 404", async () => {
    const first = await app.inject({
      method: "POST",
      url: `/api/v1/notifications/${n1Id}/read`,
      headers: { cookie: cookieA },
    });
    expect(first.statusCode).toBe(200);
    expect(first.json().notification.readAt).toBeTruthy();

    const again = await app.inject({
      method: "POST",
      url: `/api/v1/notifications/${n1Id}/read`,
      headers: { cookie: cookieA },
    });
    expect(again.statusCode).toBe(200);
    expect(again.json().notification.readAt).toBeTruthy();

    const other = await app.inject({
      method: "POST",
      url: `/api/v1/notifications/${bOnlyId}/read`,
      headers: { cookie: cookieA },
    });
    expect(other.statusCode).toBe(404);
  });

  it("mark all read clears unread", async () => {
    const all = await app.inject({
      method: "POST",
      url: "/api/v1/notifications/read-all",
      headers: { cookie: cookieA },
    });
    expect(all.statusCode).toBe(200);
    expect(all.json().updated).toBeGreaterThanOrEqual(1);

    const count = await app.inject({
      method: "GET",
      url: "/api/v1/notifications/unread-count",
      headers: { cookie: cookieA },
    });
    expect(count.statusCode).toBe(200);
    expect(count.json().count).toBe(0);
  });

  it("preferences default then upsert email; inApp false rejected", async () => {
    const get1 = await app.inject({
      method: "GET",
      url: "/api/v1/notifications/preferences",
      headers: { cookie: cookieA },
    });
    expect(get1.statusCode).toBe(200);
    expect(get1.json().preferences).toEqual({
      inApp: true,
      email: true,
      webPush: false,
      appPush: false,
    });

    const bad = await app.inject({
      method: "PATCH",
      url: "/api/v1/notifications/preferences",
      headers: { cookie: cookieA },
      payload: { inApp: false },
    });
    expect(bad.statusCode).toBe(400);
    expect(bad.json().error.code).toBe("IN_APP_REQUIRED");

    const patch = await app.inject({
      method: "PATCH",
      url: "/api/v1/notifications/preferences",
      headers: { cookie: cookieA },
      payload: { email: false },
    });
    expect(patch.statusCode).toBe(200);
    expect(patch.json().preferences.email).toBe(false);
    expect(patch.json().preferences.inApp).toBe(true);

    const get2 = await app.inject({
      method: "GET",
      url: "/api/v1/notifications/preferences",
      headers: { cookie: cookieA },
    });
    expect(get2.statusCode).toBe(200);
    expect(get2.json().preferences.email).toBe(false);
    expect(get2.json().preferences.inApp).toBe(true);

    // T-110: toggling webPush leaves email untouched.
    const pushOn = await app.inject({
      method: "PATCH",
      url: "/api/v1/notifications/preferences",
      headers: { cookie: cookieA },
      payload: { webPush: true },
    });
    expect(pushOn.statusCode).toBe(200);
    expect(pushOn.json().preferences).toMatchObject({ webPush: true, email: false, inApp: true });
    const pushOff = await app.inject({
      method: "PATCH",
      url: "/api/v1/notifications/preferences",
      headers: { cookie: cookieA },
      payload: { webPush: false },
    });
    expect(pushOff.statusCode).toBe(200);
    expect(pushOff.json().preferences).toMatchObject({ webPush: false, email: false });

    const unauth = await app.inject({
      method: "GET",
      url: "/api/v1/notifications/preferences",
    });
    expect(unauth.statusCode).toBe(401);
  });
});
