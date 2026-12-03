import { Worker } from "bullmq";
import {
  NOTIFICATION_EMAIL_QUEUE,
  createRedisConnection,
  type NotificationEmailJobData,
} from "./lib/notification-email-queue.js";
import { processNotificationEmailJob } from "./lib/notification-email.js";

const redis = createRedisConnection();
if (!redis) {
  console.error("REDIS_URL is required for notification-email worker");
  process.exit(1);
}
const connection = redis;

const worker = new Worker<NotificationEmailJobData>(
  NOTIFICATION_EMAIL_QUEUE,
  async (job) => {
    const result = await processNotificationEmailJob(job.data.notificationId, {
      error: (obj, msg) => console.error(msg ?? "error", obj),
      warn: (obj, msg) => console.warn(msg ?? "warn", obj),
      info: (obj, msg) => console.info(msg ?? "info", obj),
    });
    return result;
  },
  {
    connection,
    concurrency: 5,
  },
);

worker.on("failed", (job, err) => {
  console.error("[notification-email] job failed", {
    jobId: job?.id,
    attemptsMade: job?.attemptsMade,
    err: err.message,
  });
});

worker.on("completed", (job, result) => {
  console.info("[notification-email] job completed", {
    jobId: job.id,
    result,
  });
});

console.info(
  `[notification-email] worker listening on queue "${NOTIFICATION_EMAIL_QUEUE}"`,
);

async function shutdown() {
  await worker.close();
  try {
    await connection.quit();
  } catch {
    connection.disconnect();
  }
  process.exit(0);
}

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());
