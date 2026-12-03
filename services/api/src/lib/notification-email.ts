import { prisma } from "./prisma.js";
import { config } from "./config.js";
import { sendMail } from "./mailer.js";
import { enqueueNotificationEmail } from "./notification-email-queue.js";

/** Align with preference defaults: missing row ⇒ email on. */
function emailPrefOrDefault(email: boolean | null | undefined): boolean {
  return email ?? true;
}

/** Types that fan out to email in MVP. */
export const EMAIL_NOTIFICATION_TYPES = new Set([
  "mention",
  "comment_reply",
]);

export function isEmailNotificationType(type: string): boolean {
  return EMAIL_NOTIFICATION_TYPES.has(type);
}

function truncateBody(text: string, max = 120): string {
  const t = text.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1)}…`;
}

function deepLinkFromPayload(payload: unknown): string | null {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return null;
  }
  const p = payload as Record<string, unknown>;
  if (typeof p.href === "string" && p.href.length > 0) return p.href;
  const spaceId = typeof p.spaceId === "string" ? p.spaceId : null;
  const pageId = typeof p.pageId === "string" ? p.pageId : null;
  if (!spaceId) return null;
  const base = config.webOrigin.replace(/\/$/, "");
  if (pageId) return `${base}/spaces/${spaceId}?page=${pageId}`;
  return `${base}/spaces/${spaceId}`;
}

export type FanoutGateInput = {
  type: string;
  emailVerifiedAt: Date | null;
  emailPref: boolean;
};

export function shouldSendNotificationEmail(input: FanoutGateInput): boolean {
  if (!isEmailNotificationType(input.type)) return false;
  if (!input.emailVerifiedAt) return false;
  if (!input.emailPref) return false;
  return true;
}

type LogLike = {
  error: (obj: unknown, msg?: string) => void;
  warn?: (obj: unknown, msg?: string) => void;
  info?: (obj: unknown, msg?: string) => void;
};

/**
 * After in-app persist: gate + enqueue. Never throws.
 */
export async function safeEnqueueNotificationEmail(
  notificationId: string,
  userId: string,
  type: string,
  log?: LogLike,
): Promise<void> {
  if (config.notificationEmailDisabled) return;

  try {
    if (!isEmailNotificationType(type)) return;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        email: true,
        emailVerifiedAt: true,
        notificationPrefs: true,
      },
    });
    if (!user) return;

    const emailPref = emailPrefOrDefault(user.notificationPrefs?.email);

    if (
      !shouldSendNotificationEmail({
        type,
        emailVerifiedAt: user.emailVerifiedAt,
        emailPref,
      })
    ) {
      return;
    }

    await enqueueNotificationEmail(notificationId, log);
  } catch (err) {
    log?.error?.(
      { err, notificationId, userId, type },
      "safeEnqueueNotificationEmail failed",
    );
  }
}

export type ProcessEmailResult = "sent" | "skipped";

/**
 * Worker handler: load notification + user, send privacy-safe mail.
 */
export async function processNotificationEmailJob(
  notificationId: string,
  log?: LogLike,
): Promise<ProcessEmailResult> {
  const row = await prisma.notification.findUnique({
    where: { id: notificationId },
    include: {
      user: {
        select: {
          email: true,
          emailVerifiedAt: true,
          notificationPrefs: true,
        },
      },
    },
  });

  if (!row) {
    log?.warn?.({ notificationId }, "notification missing; skip email");
    return "skipped";
  }

  const emailPref = emailPrefOrDefault(row.user.notificationPrefs?.email);

  if (
    !shouldSendNotificationEmail({
      type: row.type,
      emailVerifiedAt: row.user.emailVerifiedAt,
      emailPref,
    })
  ) {
    return "skipped";
  }

  const link = deepLinkFromPayload(row.payload);
  const snippet = row.body ? truncateBody(row.body) : "";
  const lines = [
    row.title,
    snippet ? "" : null,
    snippet || null,
    link ? "" : null,
    link ? `打开：${link}` : null,
    "",
    "（可在设置中关闭邮件通知）",
  ].filter((x): x is string => x !== null);

  await sendMail({
    to: row.user.email,
    subject: row.title,
    text: lines.join("\n"),
  });

  log?.info?.({ notificationId, to: row.user.email }, "notification email sent");
  return "sent";
}
