import { notificationDeepLink } from "@kb/shared";
import type { PushMessage } from "./sender.js";

const TITLE_MAX = 80;
const PAGE_TITLE_MAX = 40;
const SNIPPET_MAX = 60;

/** Truncate by code points (no split emoji); adds "…" when cut. */
export function truncate(text: string, max: number): string {
  const chars = Array.from(text.trim());
  if (chars.length <= max) return chars.join("");
  return `${chars.slice(0, max - 1).join("")}…`;
}

function payloadOf(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === "object" && !Array.isArray(raw)
    ? (raw as Record<string, unknown>)
    : {};
}

/**
 * Push text for a notification (NF-08: page title + short snippet, never page body).
 * `pageTitle` is looked up by the caller from payload.pageId (null if unknown).
 */
export function buildPushMessage(
  notification: { id: string; title: string; body: string | null; payload: unknown },
  pageTitle: string | null,
): PushMessage {
  const payload = payloadOf(notification.payload);
  const parts = [
    pageTitle ? `「${truncate(pageTitle, PAGE_TITLE_MAX)}」` : "",
    notification.body ? truncate(notification.body, SNIPPET_MAX) : "",
  ];
  const pageId = typeof payload.pageId === "string" ? payload.pageId : null;
  return {
    title: truncate(notification.title, TITLE_MAX),
    body: parts.join("") || "你有一条新通知",
    href: notificationDeepLink(payload) ?? "/",
    tag: pageId ? `page:${pageId}` : `notification:${notification.id}`,
  };
}
