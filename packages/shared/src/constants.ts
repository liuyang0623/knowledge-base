export const API_PREFIX = "/api/v1" as const;

export const SPACE_ROLES = ["admin", "editor", "viewer"] as const;
export type SpaceRole = (typeof SPACE_ROLES)[number];

export const PAGE_STATUSES = ["draft", "published"] as const;
export type PageStatus = (typeof PAGE_STATUSES)[number];

/** In-app notification event types (extensible string at API boundary). */
export const NOTIFICATION_TYPES = [
  "mention",
  "comment_reply",
  "page_commented",
  "system",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
