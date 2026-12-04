import type { PushDevice } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../lib/prisma.js";
import { buildServer } from "../server.js";
import { hashPassword } from "../lib/password.js";
import { createNotification } from "../lib/notifications.js";
import {
  processNotificationPushJob,
  RetryablePushError,
  setPushEnqueueForTests,
} from "../lib/push/deliver.js";
import {
  setPushSenderForTests,
  type PushMessage,
  type PushSendResult,
  type PushSender,
} from "../lib/push/sender.js";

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

/** In-memory sender: records calls; per-token scripted results (default ok). */
class MemorySender implements PushSender {
  readonly provider = "webpush" as const;
  configured = true;
  calls: Array<{ token: string; message: PushMessage }> = [];
  results = new Map<string, PushSendResult>();
  /** Runs before a send (e.g. to simulate a concurrent re-bind). */
  beforeSend: ((device: PushDevice) => Promise<void>) | null = null;
  async send(device: PushDevice, message: PushMessage): Promise<PushSendResult> {
    await this.beforeSend?.(device);
    this.calls.push({ token: device.token, message });
    return this.results.get(device.token) ?? { ok: true };
  }
  reset() {
    this.calls = [];
    this.results.clear();
    this.beforeSend = null;
  }
}

describe.runIf(hasDb)("push delivery integration (T-110)", () => {
  const stamp = Date.now();
  const authorEmail = `pushd_author_${stamp}@example.com`;
  const targetEmail = `pushd_target_${stamp}@example.com`;
  const password = "password123";
  const slug = `push-delivery-${stamp}`;
  const token1 = `https://fcm.googleapis.com/fcm/send/d1-${stamp}`;
  const token2 = `https://updates.push.services.mozilla.com/wpush/v2/d2-${stamp}`;
  let app: Awaited<ReturnType<typeof buildServer>>;
  let authorCookie = "";
  let targetCookie = "";
  let authorId = "";
  let targetId = "";
  /** Two login sessions of the target = two browsers. */
  let session1Id = "";
  let session2Id = "";
  let spaceId = "";
  let pageId = "";
  const sender = new MemorySender();
  let enqueued: string[] = [];

  const captureEnqueue = async (id: string) => {
    enqueued.push(id);
    return true;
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

  const register = async (cookie: string, token: string) => {
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/push/devices",
      headers: { cookie },
      payload: { platform: "web", provider: "webpush", token, keys: KEYS },
    });
    expect(res.statusCode).toBe(201);
    return res.json().device.id as string;
  };

  const setWebPush = async (webPush: boolean) => {
    const res = await app.inject({
      method: "PATCH",
      url: "/api/v1/notifications/preferences",
      headers: { cookie: targetCookie },
      payload: { webPush },
    });
    expect(res.statusCode).toBe(200);
  };

  const deviceOf = (token: string) =>
    prisma.pushDevice.findUniqueOrThrow({
      where: { provider_token: { provider: "webpush", token } },
    });

  /** Author @-mentions the target in a new root comment; returns the response. */
  const mentionTarget = async (text = "请看一下") => {
    const res = await app.inject({
      method: "POST",
      url: `/api/v1/pages/${pageId}/comments`,
      headers: { cookie: authorCookie },
      payload: { body: `${text} @Target`, mentionedUserIds: [targetId] },
    });
    expect(res.statusCode).toBe(201);
    return res;
  };

  /** Mention notification created directly (no HTTP); goes through the same fan-out. */
  const createMention = async (title = "提及") =>
    (
      await createNotification({
        userId: targetId,
        type: "mention",
        title,
        payload: { spaceId, pageId },
      })
    ).id;

  beforeAll(async () => {
    process.env.AUTH_EMAIL_DRIVER = "log";
    process.env.NOTIFICATION_EMAIL_DISABLED = "1";
    delete process.env.NOTIFICATION_PUSH_DISABLED;
    setPushSenderForTests(sender);
    app = await buildServer();
    await app.ready();

    authorId = (await ensureUser(authorEmail, password, "Author")).id;
    targetId = (await ensureUser(targetEmail, password, "Target")).id;
    authorCookie = await login(authorEmail);
    targetCookie = await login(targetEmail);
    const targetCookie2 = await login(targetEmail);

    const space = await app.inject({
      method: "POST",
      url: "/api/v1/spaces",
      headers: { cookie: authorCookie },
      payload: { name: "Push Space", slug },
    });
    expect(space.statusCode).toBe(201);
    spaceId = space.json().space.id;
    const member = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/members`,
      headers: { cookie: authorCookie },
      payload: { email: targetEmail, role: "editor" },
    });
    expect(member.statusCode).toBeLessThan(300);
    const page = await app.inject({
      method: "POST",
      url: `/api/v1/spaces/${spaceId}/pages`,
      headers: { cookie: authorCookie },
      payload: { title: "推送测试页" },
    });
    expect(page.statusCode).toBe(201);
    pageId = page.json().page.id;

    // Register through the API once to learn the two session ids.
    await register(targetCookie, token1);
    await register(targetCookie2, token2);
    session1Id = (await deviceOf(token1)).sessionId;
    session2Id = (await deviceOf(token2)).sessionId;
    expect(session1Id).not.toBe(session2Id);
  });

  // Every test starts from the same state, so each can run alone:
  // webPush on, both sessions valid, exactly two active devices, one per session.
  beforeEach(async () => {
    sender.reset();
    enqueued = [];
    setPushEnqueueForTests(captureEnqueue);
    const future = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await prisma.session.updateMany({
      where: { id: { in: [session1Id, session2Id] } },
      data: { expiresAt: future },
    });
    await prisma.pushDevice.deleteMany({
      where: { userId: targetId, token: { notIn: [token1, token2] } },
    });
    for (const [token, sessionId] of [
      [token1, session1Id],
      [token2, session2Id],
    ] as const) {
      const data = { userId: targetId, sessionId, keys: KEYS, disabledAt: null };
      await prisma.pushDevice.upsert({
        where: { provider_token: { provider: "webpush", token } },
        create: { ...data, platform: "web", provider: "webpush", token },
        update: data,
      });
    }
    await prisma.notificationPreference.upsert({
      where: { userId: targetId },
      create: { userId: targetId, inApp: true, email: false, webPush: true },
      update: { webPush: true },
    });
  });

  afterAll(async () => {
    setPushSenderForTests(null);
    setPushEnqueueForTests(null);
    const userIds = [authorId, targetId].filter(Boolean);
    await prisma.notificationDelivery.deleteMany({
      where: { notification: { userId: { in: userIds } } },
    });
    await prisma.notification.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.notificationPreference.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.pushDevice.deleteMany({ where: { userId: { in: userIds } } });
    if (pageId) await prisma.comment.deleteMany({ where: { pageId } });
    if (spaceId) {
      await prisma.page.deleteMany({ where: { spaceId } });
      await prisma.spaceMember.deleteMany({ where: { spaceId } });
      await prisma.space.deleteMany({ where: { id: spaceId } });
    }
    await prisma.session.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await app.close();
    await prisma.$disconnect();
  });

  it("preference off: mention is not enqueued", async () => {
    await setWebPush(false);
    await mentionTarget();
    expect(enqueued).toEqual([]);
  });

  it("mention reaches every device and records sent", async () => {
    await mentionTarget("第一次");
    expect(enqueued).toHaveLength(1);
    const id = enqueued[0]!;

    const result = await processNotificationPushJob(id, 1);
    expect(result).toEqual({ sent: 2, skipped: 0, failed: 0 });
    expect(sender.calls.map((c) => c.token).sort()).toEqual([token1, token2].sort());
    const msg = sender.calls[0]!.message;
    expect(msg.body).toContain("「推送测试页」");
    expect(msg.href).toContain(pageId);
    expect(msg.tag).toBe(`page:${pageId}`);

    const deliveries = await prisma.notificationDelivery.findMany({
      where: { notificationId: id },
    });
    expect(deliveries).toHaveLength(2);
    expect(deliveries.every((d) => d.status === "sent" && d.channel === "web_push")).toBe(true);
  });

  it("page_commented is never pushed", async () => {
    await createNotification({
      userId: targetId,
      type: "page_commented",
      title: "有人评论了你的页面",
      payload: { spaceId, pageId },
    });
    expect(enqueued).toEqual([]);
  });

  it("turning the preference off after enqueue stops the send", async () => {
    const id = await createMention("入队后关闭");
    expect(enqueued).toEqual([id]);
    await setWebPush(false);
    const result = await processNotificationPushJob(id, 1);
    expect(result).toEqual({ sent: 0, skipped: 0, failed: 0 });
    expect(sender.calls).toEqual([]);
  });

  it("retry skips devices already sent", async () => {
    const id = await createMention("重试");
    sender.results.set(token2, {
      ok: false,
      invalidSubscription: false,
      retryable: true,
      error: "503",
    });
    await expect(processNotificationPushJob(id, 1)).rejects.toBeInstanceOf(RetryablePushError);
    expect(sender.calls).toHaveLength(2);

    sender.reset();
    const result = await processNotificationPushJob(id, 2);
    expect(result).toEqual({ sent: 1, skipped: 0, failed: 0 });
    expect(sender.calls.map((c) => c.token)).toEqual([token2]);

    const sent = await prisma.notificationDelivery.findMany({
      where: { notificationId: id, status: "sent" },
    });
    expect(sent).toHaveLength(2);
  });

  it("410 disables the device and later jobs skip it", async () => {
    const id = await createMention("失效订阅");
    sender.results.set(token2, {
      ok: false,
      invalidSubscription: true,
      retryable: false,
      error: "410",
    });
    const result = await processNotificationPushJob(id, 1);
    expect(result).toEqual({ sent: 1, skipped: 1, failed: 0 });
    const dev = await deviceOf(token2);
    expect(dev.disabledAt).not.toBeNull();
    const skipped = await prisma.notificationDelivery.findFirstOrThrow({
      where: { notificationId: id, deviceId: dev.id },
    });
    expect(skipped.status).toBe("skipped");
    expect(skipped.reason).toBe("invalid_subscription");

    sender.reset();
    const next = await createMention("再次");
    await processNotificationPushJob(next, 1);
    expect(sender.calls.map((c) => c.token)).toEqual([token1]);
  });

  it("expired session deletes its device without sending", async () => {
    const dev = await deviceOf(token1);
    await prisma.session.update({
      where: { id: dev.sessionId },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const id = await createMention("过期会话");
    const result = await processNotificationPushJob(id, 1);
    expect(result).toEqual({ sent: 1, skipped: 1, failed: 0 });
    expect(sender.calls.map((c) => c.token)).toEqual([token2]);
    expect(await prisma.pushDevice.count({ where: { id: dev.id } })).toBe(0);
    const reasons = await prisma.notificationDelivery.findMany({
      where: { notificationId: id, status: "skipped" },
      select: { reason: true },
    });
    expect(reasons).toEqual([{ reason: "session_expired" }]);
  });

  it("device re-bound to another account mid-job is not sent to", async () => {
    const authorSession = await prisma.session.findFirstOrThrow({ where: { userId: authorId } });
    const id = await createMention("改绑竞态");
    // While the first device is being sent, the other browser's subscription is
    // registered by another account (what POST /push/devices upsert does).
    sender.beforeSend = async (device) => {
      if (sender.calls.length > 0) return;
      const other = device.token === token1 ? token2 : token1;
      await prisma.pushDevice.update({
        where: { provider_token: { provider: "webpush", token: other } },
        data: { userId: authorId, sessionId: authorSession.id },
      });
    };
    const result = await processNotificationPushJob(id, 1);
    expect(result).toEqual({ sent: 1, skipped: 1, failed: 0 });
    expect(sender.calls).toHaveLength(1);
    const reasons = await prisma.notificationDelivery.findMany({
      where: { notificationId: id, status: "skipped" },
      select: { reason: true },
    });
    expect(reasons).toEqual([{ reason: "device_changed" }]);
  });

  it("comment still returns 201 when the push queue is unavailable", async () => {
    setPushEnqueueForTests(async () => false);
    const res = await mentionTarget("队列不可用");
    expect(res.json().comment.id).toBeTruthy();

    setPushEnqueueForTests(async () => {
      throw new Error("redis down");
    });
    const res2 = await mentionTarget("队列抛错");
    expect(res2.json().comment.id).toBeTruthy();
  });
});
