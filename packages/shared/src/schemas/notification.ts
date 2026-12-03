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

/** PATCH body for notification preferences (T-81). Push fields ignored. */
export const updateNotificationPreferencesSchema = z
  .object({
    email: z.boolean().optional(),
    /** Must stay true (常开); false → 400. */
    inApp: z.boolean().optional(),
  })
  .strict();

export type UpdateNotificationPreferencesInput = z.infer<
  typeof updateNotificationPreferencesSchema
>;
