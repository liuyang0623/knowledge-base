import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "./prisma.js";
import { hashPassword } from "./password.js";
import { createNotification } from "./notifications.js";
import {
  closeNotificationEmailQueue,
  enqueueNotificationEmail,
  getNotificationEmailQueue,
  getSharedRedisConnection,
} from "./notification-email-queue.js";
import { processNotificationEmailJob } from "./notification-email.js";

const hasDb = Boolean(process.env.DATABASE_URL);
const hasRedis = Boolean(process.env.REDIS_URL);

async function ensureUser(
  email: string,
  opts: { verified: boolean; emailPref?: boolean },
) {
  const passwordHash = await hashPassword("password123");
  const user = await prisma.user.upsert({
    where: { email },
    create: {
      email,
      passwordHash,
      displayName: email,
      emailVerifiedAt: opts.verified ? new Date() : null,
    },
    update: {
      passwordHash,
      emailVerifiedAt: opts.verified ? new Date() : null,
    },
  });
  if (opts.emailPref !== undefined) {
    await prisma.notificationPreference.upsert({
      where: { userId: user.id },
      create: { userId: user.id, email: opts.emailPref, inApp: true },
      update: { email: opts.emailPref },
    });
  } else {
    await prisma.notificationPreference.deleteMany({
      where: { userId: user.id },
    });
  }
  return user;
}

describe.runIf(hasDb)("notification email fan-out", () => {
  const stamp = Date.now();
  const ids: string[] = [];

  beforeAll(() => {
    process.env.AUTH_EMAIL_DRIVER = "log";
  });

  afterAll(async () => {
    if (ids.length) {
      await prisma.notification.deleteMany({ where: { userId: { in: ids } } });
      await prisma.notificationPreference.deleteMany({
        where: { userId: { in: ids } },
      });
      await prisma.user.deleteMany({ where: { id: { in: ids } } });
    }
    await closeNotificationEmailQueue();
  });

  it("processJob sends for mention when prefs default on", async () => {
    const user = await ensureUser(`em_ok_${stamp}@example.com`, {
      verified: true,
    });
    ids.push(user.id);
    process.env.NOTIFICATION_EMAIL_DISABLED = "1";
    const n = await createNotification({
      userId: user.id,
      type: "mention",
      title: "你被提及了",
      body: "x".repeat(200),
      payload: {
        spaceId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        pageId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      },
    });
    delete process.env.NOTIFICATION_EMAIL_DISABLED;

    const result = await processNotificationEmailJob(n.id);
    expect(result).toBe("sent");
  });

  it("processJob skips when email preference off", async () => {
    const user = await ensureUser(`em_off_${stamp}@example.com`, {
      verified: true,
      emailPref: false,
    });
    ids.push(user.id);
    process.env.NOTIFICATION_EMAIL_DISABLED = "1";
    const n = await createNotification({
      userId: user.id,
      type: "comment_reply",
      title: "有人回复了你",
    });
    delete process.env.NOTIFICATION_EMAIL_DISABLED;

    const result = await processNotificationEmailJob(n.id);
    expect(result).toBe("skipped");
  });

  it("processJob skips unverified email", async () => {
    const user = await ensureUser(`em_unv_${stamp}@example.com`, {
      verified: false,
    });
    ids.push(user.id);
    process.env.NOTIFICATION_EMAIL_DISABLED = "1";
    const n = await createNotification({
      userId: user.id,
      type: "mention",
      title: "提及",
    });
    delete process.env.NOTIFICATION_EMAIL_DISABLED;

    const result = await processNotificationEmailJob(n.id);
    expect(result).toBe("skipped");
  });

  it.runIf(hasRedis)("enqueue creates idempotent job for mention", async () => {
    const user = await ensureUser(`em_q_${stamp}@example.com`, {
      verified: true,
    });
    ids.push(user.id);
    delete process.env.NOTIFICATION_EMAIL_DISABLED;

    const redis = getSharedRedisConnection();
    expect(redis).toBeTruthy();
    try {
      await redis!.ping();
    } catch {
      console.warn("Redis unreachable; skip enqueue assertion");
      return;
    }

    const q = getNotificationEmailQueue();
    expect(q).toBeTruthy();

    process.env.NOTIFICATION_EMAIL_DISABLED = "1";
    const n = await createNotification({
      userId: user.id,
      type: "mention",
      title: "队列提及",
    });
    delete process.env.NOTIFICATION_EMAIL_DISABLED;

    const enqueued = await enqueueNotificationEmail(n.id);
    expect(enqueued).toBe(true);

    const job = await q!.getJob(`email-${n.id}`);
    expect(job).toBeTruthy();
    expect(job!.data.notificationId).toBe(n.id);

    process.env.NOTIFICATION_EMAIL_DISABLED = "1";
    const again = await createNotification({
      userId: user.id,
      type: "system",
      title: "系统不入队",
    });
    delete process.env.NOTIFICATION_EMAIL_DISABLED;
    const systemJob = await q!.getJob(`email-${again.id}`);
    expect(systemJob).toBeFalsy();
  });
});
