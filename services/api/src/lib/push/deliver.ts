import type { Notification } from "@prisma/client";
import { isPushNotificationType } from "@kb/shared";
import { config } from "../config.js";
import { prisma } from "../prisma.js";
import { buildPushMessage } from "./message.js";
import { enqueueNotificationPushJob } from "./queue.js";
import { getPushSender } from "./sender.js";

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
    include: { session: { select: { expiresAt: true } } },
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

  const record = (deviceId: string, status: string, reason: string | null = null) =>
    prisma.notificationDelivery.create({
      data: { notificationId, channel: CHANNEL, deviceId, status, reason, attempts: attempt },
    });

  let retry = false;
  const now = Date.now();
  for (const device of devices) {
    if (alreadySent.has(device.id)) continue;

    // Expired sessions linger until reused; never push to a logged-out browser.
    if (device.session.expiresAt.getTime() <= now) {
      await record(device.id, "skipped", "session_expired");
      await prisma.pushDevice.delete({ where: { id: device.id } }).catch(() => undefined);
      result.skipped += 1;
      continue;
    }

    const res = await sender.send(device, message);
    if (res.ok) {
      await record(device.id, "sent");
      result.sent += 1;
    } else if (res.invalidSubscription) {
      await prisma.pushDevice.update({
        where: { id: device.id },
        data: { disabledAt: new Date() },
      });
      await record(device.id, "skipped", "invalid_subscription");
      result.skipped += 1;
    } else {
      await record(device.id, "failed", `error:${res.error}`);
      result.failed += 1;
      if (res.retryable) retry = true;
    }
  }

  if (retry) {
    throw new RetryablePushError(`transient push failure for ${notificationId}`);
  }
  return result;
}
