import { Queue } from "bullmq";
import { getSharedRedisConnection, withEnqueueTimeout } from "../notification-email-queue.js";

export const NOTIFICATION_PUSH_QUEUE = "notification-push";

export type NotificationPushJobData = { notificationId: string };

let queue: Queue<NotificationPushJobData> | null = null;

export function getNotificationPushQueue(): Queue<NotificationPushJobData> | null {
  const connection = getSharedRedisConnection();
  if (!connection) return null;
  if (!queue) {
    queue = new Queue<NotificationPushJobData>(NOTIFICATION_PUSH_QUEUE, {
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

export async function closeNotificationPushQueue(): Promise<void> {
  if (!queue) return;
  try {
    await queue.close();
  } catch {
    // ignore close races in tests
  }
  queue = null;
}

/** Idempotent per notification (`jobId = push-<id>`; BullMQ forbids ':'). */
export async function enqueueNotificationPushJob(notificationId: string): Promise<boolean> {
  const q = getNotificationPushQueue();
  if (!q) return false;
  try {
    await withEnqueueTimeout(
      q.add("send", { notificationId }, { jobId: `push-${notificationId}` }),
    );
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/already exists|JobId/i.test(msg)) return true;
    throw err;
  }
}
