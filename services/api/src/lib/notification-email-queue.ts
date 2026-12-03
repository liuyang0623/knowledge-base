import { Queue } from "bullmq";
import IORedis from "ioredis";
import { config } from "./config.js";

export const NOTIFICATION_EMAIL_QUEUE = "notification-email";

export type NotificationEmailJobData = {
  notificationId: string;
};

let queue: Queue<NotificationEmailJobData> | null = null;
let sharedConnection: IORedis | null = null;

export function createRedisConnection(): IORedis | null {
  const url = config.redisUrl;
  if (!url) return null;
  return new IORedis(url, {
    maxRetriesPerRequest: null,
  });
}

export function getSharedRedisConnection(): IORedis | null {
  if (sharedConnection) return sharedConnection;
  sharedConnection = createRedisConnection();
  return sharedConnection;
}

export function getNotificationEmailQueue(): Queue<NotificationEmailJobData> | null {
  const connection = getSharedRedisConnection();
  if (!connection) return null;
  if (!queue) {
    queue = new Queue<NotificationEmailJobData>(NOTIFICATION_EMAIL_QUEUE, {
      connection,
      defaultJobOptions: {
        attempts: 5,
        backoff: { type: "exponential", delay: 2000 },
        removeOnComplete: 1000,
        removeOnFail: 5000,
      },
    });
  }
  return queue;
}

/** Close shared queue + Redis (tests / shutdown). */
export async function closeNotificationEmailQueue(): Promise<void> {
  if (queue) {
    try {
      await queue.close();
    } catch {
      // ignore close races in tests
    }
    queue = null;
  }
  if (sharedConnection) {
    try {
      await sharedConnection.quit();
    } catch {
      sharedConnection.disconnect();
    }
    sharedConnection = null;
  }
}

/**
 * Enqueue email fan-out. Idempotent jobId = notification id.
 * Returns false if Redis unset or add failed (caller should not throw).
 */
export async function enqueueNotificationEmail(
  notificationId: string,
  log?: { error: (obj: unknown, msg?: string) => void; warn?: (obj: unknown, msg?: string) => void },
): Promise<boolean> {
  const q = getNotificationEmailQueue();
  if (!q) {
    log?.warn?.(
      { notificationId },
      "REDIS_URL unset; skip notification email enqueue",
    );
    return false;
  }

  try {
    await q.add(
      "send",
      { notificationId },
      // BullMQ custom jobId must not contain ':'
      { jobId: `email-${notificationId}` },
    );
    return true;
  } catch (err) {
    // BullMQ throws on duplicate jobId when job still exists — treat as success
    const msg = err instanceof Error ? err.message : String(err);
    if (/already exists|JobId/i.test(msg)) {
      return true;
    }
    log?.error?.(
      { err, notificationId },
      "notification email enqueue failed",
    );
    return false;
  }
}
