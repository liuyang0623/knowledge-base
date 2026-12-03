import type { Notification } from "@prisma/client";
import { safeEnqueueNotificationEmail } from "./notification-email.js";
import { safeEnqueueNotificationPush } from "./push/deliver.js";

type LogLike = {
  error: (obj: unknown, msg?: string) => void;
  warn?: (obj: unknown, msg?: string) => void;
};

/**
 * Single entry for out-of-app channels after an in-app notification is stored (T-110).
 * Each channel gates itself and never throws; App Push (T-201) adds a branch here.
 */
export async function fanOutNotification(row: Notification, log?: LogLike): Promise<void> {
  await safeEnqueueNotificationEmail(row.id, row.userId, row.type, log);
  await safeEnqueueNotificationPush(row, log);
}
