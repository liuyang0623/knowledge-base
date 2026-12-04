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

/**
 * Producer connection used inside HTTP requests (email + push enqueue). Unlike the
 * worker connection it fails fast when Redis is unreachable, so a comment request
 * never waits on Redis (BullMQ: producers should not use `maxRetriesPerRequest: null`).
 */
export function getSharedRedisConnection(): IORedis | null {
  if (sharedConnection) return sharedConnection;
  const url = config.redisUrl;
  if (!url) return null;
  sharedConnection = new IORedis(url, {
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    connectTimeout: 2000,
  });
  // Errors surface on the failing command; keep the client from crashing the process.
  sharedConnection.on("error", () => undefined);
  return sharedConnection;
}

/** Upper bound for one enqueue inside a request; the job is idempotent if it lands late. */
export const ENQUEUE_TIMEOUT_MS = 2000;

export async function withEnqueueTimeout<T>(p: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      p,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("enqueue timed out")), ENQUEUE_TIMEOUT_MS);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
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
    // Connection errors surface on add() (logged by the caller); without a listener
    // BullMQ prints every reconnect failure.
    queue.on("error", () => undefined);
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
    await withEnqueueTimeout(
      q.add(
        "send",
        { notificationId },
        // BullMQ custom jobId must not contain ':'
        { jobId: `email-${notificationId}` },
      ),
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
