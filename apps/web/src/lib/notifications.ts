import { ApiError } from "@kb/api-client";
import type { PublicNotification } from "@kb/shared";

import { toast } from "@/components/ui/message-toast";
import { api } from "@/lib/api";

/** Deep-link rule lives in shared so push payloads use the same paths (T-110). */
export { notificationDeepLink } from "@kb/shared";

/**
 * Mark an unread notification as read. Returns true if it was marked by this call.
 * Failures toast but never throw, so navigation can still proceed.
 */
export async function markNotificationReadQuietly(
  item: PublicNotification,
): Promise<boolean> {
  if (item.readAt) return false;
  try {
    await api.markNotificationRead(item.id);
    return true;
  } catch (err) {
    toast.error(
      err instanceof ApiError ? err.message || "标记失败" : "标记失败",
    );
    return false;
  }
}
