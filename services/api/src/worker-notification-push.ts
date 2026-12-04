import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { Worker } from "bullmq";
import { createRedisConnection } from "./lib/notification-email-queue.js";
import { processNotificationPushJob } from "./lib/push/deliver.js";
import { NOTIFICATION_PUSH_QUEUE, type NotificationPushJobData } from "./lib/push/queue.js";
import { config } from "./lib/config.js";

// Load services/api/.env before the checks below. Without this, env only arrives when
// Prisma first connects, so the VAPID check ran too early and always warned.
// Existing process env wins (loadEnvFile does not override).
const envFile = fileURLToPath(new URL("../.env", import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

const redis = createRedisConnection();
if (!redis) {
  console.error("REDIS_URL is required for notification-push worker");
  process.exit(1);
}
if (!config.vapid.configured) {
  console.warn(
    `[notification-push] VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY unset in ${envFile}; jobs will be skipped`,
  );
}
const connection = redis;

const log = {
  error: (obj: unknown, msg?: string) => console.error(msg ?? "error", obj),
  warn: (obj: unknown, msg?: string) => console.warn(msg ?? "warn", obj),
  info: (obj: unknown, msg?: string) => console.info(msg ?? "info", obj),
};

const worker = new Worker<NotificationPushJobData>(
  NOTIFICATION_PUSH_QUEUE,
  // attemptsMade counts finished attempts, so this run is attemptsMade + 1.
  async (job) => processNotificationPushJob(job.data.notificationId, job.attemptsMade + 1, log),
  { connection, concurrency: 5 },
);

worker.on("failed", (job, err) => {
  console.error("[notification-push] job failed", {
    jobId: job?.id,
    attemptsMade: job?.attemptsMade,
    err: err.message,
  });
});

worker.on("completed", (job, result) => {
  console.info("[notification-push] job completed", { jobId: job.id, result });
});

console.info(`[notification-push] worker listening on queue "${NOTIFICATION_PUSH_QUEUE}"`);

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
