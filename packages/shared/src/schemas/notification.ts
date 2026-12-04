import { z } from "zod";
import { NOTIFICATION_TYPES } from "../constants";

export const notificationTypeSchema = z.enum(NOTIFICATION_TYPES);

export const notificationPayloadSchema = z
  .object({
    spaceId: z.string().uuid().optional(),
    pageId: z.string().uuid().optional(),
    commentId: z.string().uuid().optional(),
    href: z.string().max(2000).optional(),
  })
  .passthrough();

export type NotificationPayload = z.infer<typeof notificationPayloadSchema>;

export const listNotificationsQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
  cursor: z.string().uuid().optional(),
});

export type ListNotificationsQuery = z.infer<
  typeof listNotificationsQuerySchema
>;

/** PATCH body for notification preferences (T-81; `webPush` since T-110). */
export const updateNotificationPreferencesSchema = z
  .object({
    email: z.boolean().optional(),
    /** Must stay true (常开); false → 400. */
    inApp: z.boolean().optional(),
    /** Browser push master switch for all of the user's browsers (T-110). */
    webPush: z.boolean().optional(),
  })
  .strict();

/**
 * In-app path for a notification: explicit site-relative `href`, else space/page ids.
 * Shared by the web notification menu, the home page and push payloads (T-110).
 */
export function notificationDeepLink(payload: Record<string, unknown>): string | null {
  if (
    typeof payload.href === "string" &&
    payload.href.startsWith("/") &&
    !payload.href.startsWith("//")
  ) {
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

export type UpdateNotificationPreferencesInput = z.infer<
  typeof updateNotificationPreferencesSchema
>;
