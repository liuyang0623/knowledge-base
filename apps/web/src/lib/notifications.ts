import { ApiError } from "@kb/api-client";
import type { PublicNotification } from "@kb/shared";

import { toast } from "@/components/ui/message-toast";
import { api } from "@/lib/api";

/** In-app deep link for a notification: explicit `href`, else space/page ids. */
export function notificationDeepLink(
  payload: Record<string, unknown>,
): string | null {
  if (typeof payload.href === "string" && payload.href.startsWith("/")) {
    return payload.href;
  }
  const spaceId = payload.spaceId;
  const pageId = payload.pageId;
  if (typeof spaceId === "string" && typeof pageId === "string") {
    return `/spaces/${spaceId}?page=${encodeURIComponent(pageId)}`;
  }
  if (typeof spaceId === "string") {
    return `/spaces/${spaceId}`;
  }
  return null;
}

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
