import type { Notification } from "@prisma/client";
import { isPushNotificationType } from "@kb/shared";
import { config } from "../config.js";
import { prisma } from "../prisma.js";
import { buildPushMessage } from "./message.js";
import { enqueueNotificationPushJob } from "./queue.js";
import { getPushSender, type PushMessage, type PushSender } from "./sender.js";
import { SEND_TIMEOUT_MS } from "./web-push-sender.js";

type LogLike = {
  error: (obj: unknown, msg?: string) => void;
  warn?: (obj: unknown, msg?: string) => void;
  info?: (obj: unknown, msg?: string) => void;
};

const CHANNEL = "web_push";

/** Devices that may receive Web Push for a user. */
function activeWebDevices(userId: string) {
  return prisma.pushDevice.findMany({
    where: { userId, provider: "webpush", disabledAt: null },
    select: { id: true },
  });
}

async function webPushEnabled(userId: string): Promise<boolean> {
  const prefs = await prisma.notificationPreference.findUnique({
    where: { userId },
    select: { webPush: true },
  });
  return prefs?.webPush ?? false; // no row ⇒ default off
}

let enqueueImpl: (notificationId: string) => Promise<boolean> = enqueueNotificationPushJob;

/** Test hook: capture or fail enqueues instead of using Redis; `null` restores. */
export function setPushEnqueueForTests(fn: ((notificationId: string) => Promise<boolean>) | null) {
  enqueueImpl = fn ?? enqueueNotificationPushJob;
}

export type PushEnqueueResult = "queued" | "skipped" | "unavailable";

/**
 * After the in-app row is stored: gate, then enqueue. Never throws (the comment or
 * save that produced the notification must stay successful).
 */
export async function safeEnqueueNotificationPush(
  row: Pick<Notification, "id" | "userId" | "type">,
  log?: LogLike,
): Promise<PushEnqueueResult> {
  try {
    if (config.notificationPushDisabled) return "skipped";
    if (!isPushNotificationType(row.type)) return "skipped";
    if (!getPushSender().configured) return "skipped";
    if (!(await webPushEnabled(row.userId))) return "skipped";
    const hasDevice = await prisma.pushDevice.count({
      where: { userId: row.userId, provider: "webpush", disabledAt: null },
    });
    if (hasDevice === 0) return "skipped";

    const queued = await enqueueImpl(row.id);
    if (!queued) {
      log?.warn?.({ notificationId: row.id }, "push queue unavailable (REDIS_URL unset?)");
      return "unavailable";
    }
    return "queued";
  } catch (err) {
    log?.error({ err, notificationId: row.id }, "safeEnqueueNotificationPush failed");
    return "unavailable";
  }
}

export class RetryablePushError extends Error {}

type DeviceOutcome =
  | { kind: "gone" }
  | { kind: "expired" }
  | { kind: "sent" }
  | { kind: "invalid" }
  | { kind: "failed"; error: string; retryable: boolean };

/**
 * Send to one device while holding its row lock. Re-binding (register upsert) and
 * logout (session cascade delete) need the same row, so they wait until the send is
 * done: ownership, session validity and keys are re-read under the lock and cannot
 * change between the check and the send.
 */
async function sendToLockedDevice(
  deviceId: string,
  userId: string,
  sender: PushSender,
  message: PushMessage,
): Promise<DeviceOutcome> {
  return prisma.$transaction(
    async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM push_devices
        WHERE id = ${deviceId}::uuid
          AND user_id = ${userId}::uuid
          AND provider = 'webpush'
          AND disabled_at IS NULL
        FOR UPDATE`;
      if (locked.length === 0) return { kind: "gone" };

      const device = await tx.pushDevice.findUnique({
        where: { id: deviceId },
        include: { session: { select: { expiresAt: true } } },
      });
      if (!device) return { kind: "gone" };

      // Expired sessions linger until reused; never push to a logged-out browser.
      if (device.session.expiresAt.getTime() <= Date.now()) {
        await tx.pushDevice.deleteMany({ where: { id: device.id, sessionId: device.sessionId } });
        return { kind: "expired" };
      }

      const res = await sender.send(device, message);
      if (res.ok) return { kind: "sent" };
      if (res.invalidSubscription) {
        await tx.pushDevice.update({ where: { id: device.id }, data: { disabledAt: new Date() } });
        return { kind: "invalid" };
      }
      return { kind: "failed", error: res.error, retryable: res.retryable };
    },
    { maxWait: 5_000, timeout: SEND_TIMEOUT_MS + 5_000 },
  );
}

export type PushJobResult = { sent: number; skipped: number; failed: number };

/**
 * Worker handler. Re-reads preference and devices (they may have changed since
 * enqueue), sends to each active device, records one delivery row per device.
 * Throws `RetryablePushError` when any device hit a transient error so BullMQ
 * retries; devices already `sent` for this notification are skipped on retry.
 */
export async function processNotificationPushJob(
  notificationId: string,
  attempt = 1,
  log?: LogLike,
): Promise<PushJobResult> {
  const result: PushJobResult = { sent: 0, skipped: 0, failed: 0 };
  const row = await prisma.notification.findUnique({ where: { id: notificationId } });
  if (!row || !isPushNotificationType(row.type)) return result;
  if (!(await webPushEnabled(row.userId))) return result;

  const sender = getPushSender();
  if (!sender.configured) {
    log?.warn?.({ notificationId }, "web push not configured; skip");
    return result;
  }

  const devices = await activeWebDevices(row.userId);
  if (devices.length === 0) return result;

  const alreadySent = new Set(
    (
      await prisma.notificationDelivery.findMany({
        where: { notificationId, channel: CHANNEL, status: "sent" },
        select: { deviceId: true },
      })
    ).map((d) => d.deviceId),
  );

  const payload = row.payload as Record<string, unknown> | null;
  const pageId = typeof payload?.pageId === "string" ? payload.pageId : null;
  const page = pageId
    ? await prisma.page.findUnique({ where: { id: pageId }, select: { title: true } })
    : null;
  const message = buildPushMessage(row, page?.title ?? null);

  const record = (deviceId: string | null, status: string, reason: string | null = null) =>
    prisma.notificationDelivery.create({
      data: { notificationId, channel: CHANNEL, deviceId, status, reason, attempts: attempt },
    });

  let retry = false;
  for (const device of devices) {
    if (alreadySent.has(device.id)) continue;

    const outcome = await sendToLockedDevice(device.id, row.userId, sender, message);
    switch (outcome.kind) {
      case "gone":
        // Re-bound to another account, disabled or removed since the list was read.
        await record(null, "skipped", "device_changed");
        result.skipped += 1;
        break;
      case "expired":
        await record(null, "skipped", "session_expired");
        result.skipped += 1;
        break;
      case "sent":
        await record(device.id, "sent");
        result.sent += 1;
        break;
      case "invalid":
        await record(device.id, "skipped", "invalid_subscription");
        result.skipped += 1;
        break;
      case "failed":
        await record(device.id, "failed", `error:${outcome.error}`);
        result.failed += 1;
        if (outcome.retryable) retry = true;
        break;
    }
  }

  if (retry) {
    throw new RetryablePushError(`transient push failure for ${notificationId}`);
  }
  return result;
}
