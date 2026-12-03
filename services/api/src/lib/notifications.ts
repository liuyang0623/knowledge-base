import type { Notification, NotificationPreference, Prisma } from "@prisma/client";
import type {
  NotificationType,
  PublicNotification,
  PublicNotificationPreferences,
} from "@kb/shared";
import { notificationPayloadSchema } from "@kb/shared";
import { fanOutNotification } from "./notification-fanout.js";
import { prisma } from "./prisma.js";

export const DEFAULT_NOTIFICATION_PREFERENCES: PublicNotificationPreferences = {
  inApp: true,
  email: true,
  webPush: false,
  appPush: false,
};

export function toPublicNotificationPreferences(
  row: NotificationPreference | null | undefined,
): PublicNotificationPreferences {
  if (!row) return { ...DEFAULT_NOTIFICATION_PREFERENCES };
  return {
    inApp: true, // 常开 — never expose false
    email: row.email,
    webPush: row.webPush,
    appPush: row.appPush,
  };
}

export type CreateNotificationInput = {
  userId: string;
  type: NotificationType | string;
  title: string;
  body?: string | null;
  payload?: Record<string, unknown>;
};

/**
 * Persist an in-app notification (sync insert).
 * After success, fans out to email (T-82) and push (T-110) queues; never calls SMTP or
 * push services synchronously.
 */
export async function createNotification(
  input: CreateNotificationInput,
  log?: { error: (obj: unknown, msg?: string) => void; warn?: (obj: unknown, msg?: string) => void },
): Promise<Notification> {
  const parsedPayload = notificationPayloadSchema.parse(input.payload ?? {});

  const row = await prisma.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      body: input.body ?? null,
      payload: parsedPayload as Prisma.InputJsonValue,
    },
  });

  await fanOutNotification(row, log);
  return row;
}

/**
 * Best-effort notify: never throws (comment/page write must stay successful).
 */
export async function safeCreateNotification(
  input: CreateNotificationInput,
  log?: { error: (obj: unknown, msg?: string) => void },
): Promise<void> {
  try {
    await createNotification(input, log);
  } catch (err) {
    log?.error(
      { err, userId: input.userId, type: input.type },
      "createNotification failed",
    );
  }
}

function truncateBody(text: string, max = 120): string {
  const t = text.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1)}…`;
}

/** Emit mention + optional comment_reply after a comment was persisted. */
export async function emitCommentNotifications(args: {
  spaceId: string;
  pageId: string;
  commentId: string;
  commentBody: string;
  authorId: string;
  authorDisplayName: string;
  mentionUserIds: string[];
  parentAuthorId: string | null;
  /**
   * Page creator + last editor for `page_commented` (T-93). Pass `[]` for replies.
   * Deduped, minus author and this comment's mentions, filtered to current members.
   */
  pageOwnerIds?: string[];
  pageTitle?: string;
  log?: { error: (obj: unknown, msg?: string) => void };
}): Promise<void> {
  const {
    spaceId,
    pageId,
    commentId,
    commentBody,
    authorId,
    authorDisplayName,
    mentionUserIds,
    parentAuthorId,
    pageOwnerIds = [],
    pageTitle = "",
    log,
  } = args;
  const snippet = truncateBody(commentBody);
  const payload = { spaceId, pageId, commentId };

  for (const userId of mentionUserIds) {
    if (userId === authorId) continue;
    await safeCreateNotification(
      {
        userId,
        type: "mention",
        title: `${authorDisplayName} 在评论中提及了你`,
        body: snippet || null,
        payload,
      },
      log,
    );
  }

  if (parentAuthorId && parentAuthorId !== authorId) {
    await safeCreateNotification(
      {
        userId: parentAuthorId,
        type: "comment_reply",
        title: `${authorDisplayName} 回复了你的评论`,
        body: snippet || null,
        payload,
      },
      log,
    );
  }

  const ownerRecipients = await resolvePageOwnerRecipients({
    spaceId,
    authorId,
    mentionUserIds,
    pageOwnerIds,
    log,
  });
  const title = `${authorDisplayName} 评论了「${truncateBody(pageTitle, 40)}」`;
  for (const userId of ownerRecipients) {
    await safeCreateNotification(
      { userId, type: "page_commented", title, body: snippet || null, payload },
      log,
    );
  }
}

/** {creator, last editor} − author − mentioned, limited to current space members. Never throws. */
async function resolvePageOwnerRecipients(args: {
  spaceId: string;
  authorId: string;
  mentionUserIds: string[];
  pageOwnerIds: string[];
  log?: { error: (obj: unknown, msg?: string) => void };
}): Promise<string[]> {
  const mentioned = new Set(args.mentionUserIds);
  const candidates = [...new Set(args.pageOwnerIds)].filter(
    (id) => id !== args.authorId && !mentioned.has(id),
  );
  if (candidates.length === 0) return [];
  try {
    const members = await prisma.spaceMember.findMany({
      where: { spaceId: args.spaceId, userId: { in: candidates } },
      select: { userId: true },
    });
    const memberIds = new Set(members.map((m) => m.userId));
    return candidates.filter((id) => memberIds.has(id));
  } catch (err) {
    args.log?.error({ err, spaceId: args.spaceId }, "resolvePageOwnerRecipients failed");
    return [];
  }
}

export function toPublicNotification(row: Notification): PublicNotification {
  const payload =
    row.payload && typeof row.payload === "object" && !Array.isArray(row.payload)
      ? (row.payload as Record<string, unknown>)
      : {};

  return {
    id: row.id,
    type: row.type,
    title: row.title,
    body: row.body,
    payload,
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}
