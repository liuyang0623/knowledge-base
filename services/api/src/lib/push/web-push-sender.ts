import type { PushDevice } from "@prisma/client";
import webpush, { WebPushError } from "web-push";
import { config } from "../config.js";
import type { PushMessage, PushSender, PushSendResult } from "./sender.js";

/** Keep queued messages for a day if the browser is offline. */
const TTL_SEC = 24 * 60 * 60;
/** Per-request socket timeout; a timeout lands in the retryable "network" branch. */
export const SEND_TIMEOUT_MS = 10_000;

function parseKeys(raw: unknown): { p256dh: string; auth: string } | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const { p256dh, auth } = raw as Record<string, unknown>;
  return typeof p256dh === "string" && typeof auth === "string" ? { p256dh, auth } : null;
}

/** Web Push via VAPID (`web-push` library; it does not follow redirects). */
export function createWebPushSender(): PushSender {
  const vapid = config.vapid;
  return {
    provider: "webpush",
    configured: vapid.configured,
    async send(device: PushDevice, message: PushMessage): Promise<PushSendResult> {
      if (!vapid.configured) {
        return { ok: false, invalidSubscription: false, retryable: false, error: "not_configured" };
      }
      const keys = parseKeys(device.keys);
      if (!keys) {
        return { ok: false, invalidSubscription: true, retryable: false, error: "missing_keys" };
      }
      try {
        await webpush.sendNotification(
          { endpoint: device.token, keys },
          JSON.stringify(message),
          {
            TTL: TTL_SEC,
            // TTL only controls how long the push service keeps the message; without a
            // socket timeout a silent connection would hold a worker slot forever.
            timeout: SEND_TIMEOUT_MS,
            vapidDetails: {
              subject: vapid.subject,
              publicKey: vapid.publicKey,
              privateKey: vapid.privateKey,
            },
          },
        );
        return { ok: true };
      } catch (err) {
        if (err instanceof WebPushError) {
          const status = err.statusCode;
          // 404 / 410: subscription expired or unsubscribed — stop sending to it.
          if (status === 404 || status === 410) {
            return { ok: false, invalidSubscription: true, retryable: false, error: String(status) };
          }
          // 429 and 5xx are transient; other 4xx (e.g. 400, 413) will not get better.
          const retryable = status === 429 || status >= 500;
          return { ok: false, invalidSubscription: false, retryable, error: String(status) };
        }
        // Network errors (DNS, reset, timeout) are transient.
        return { ok: false, invalidSubscription: false, retryable: true, error: "network" };
      }
    },
  };
}
