import { z } from "zod";

/** Notification types that may fan out to push channels (T-110; same as email). */
export const PUSH_NOTIFICATION_TYPES = ["mention", "comment_reply"] as const;

export function isPushNotificationType(type: string): boolean {
  return (PUSH_NOTIFICATION_TYPES as readonly string[]).includes(type);
}

/**
 * Push services the API may POST to. The server sends requests to the subscription
 * endpoint, so anything else is rejected to prevent SSRF into internal networks.
 */
const EXACT_PUSH_HOSTS = new Set([
  "fcm.googleapis.com", // Chrome, Edge (Chromium on some platforms), Opera
  "updates.push.services.mozilla.com", // Firefox
  "web.push.apple.com", // Safari
]);
const PUSH_HOST_SUFFIXES = [".notify.windows.com"]; // Edge (WNS)

export function isAllowedPushEndpoint(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  if (url.username || url.password || url.port) return false;
  const host = url.hostname.toLowerCase();
  return EXACT_PUSH_HOSTS.has(host) || PUSH_HOST_SUFFIXES.some((s) => host.endsWith(s));
}

const base64url = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .regex(/^[A-Za-z0-9_-]+={0,2}$/, "must be base64url");

export const registerPushDeviceSchema = z
  .object({
    platform: z.literal("web"),
    provider: z.literal("webpush"),
    token: z
      .string()
      .max(2048)
      .refine(isAllowedPushEndpoint, "unsupported push endpoint"),
    keys: z.object({ p256dh: base64url(128), auth: base64url(64) }).strict(),
  })
  .strict();

export type RegisterPushDeviceInput = z.infer<typeof registerPushDeviceSchema>;

/** Device as returned by the API — never includes the endpoint or keys. */
export type PublicPushDevice = {
  id: string;
  platform: string;
  provider: string;
  userAgent: string | null;
  createdAt: string;
  lastSeenAt: string;
  disabled: boolean;
  /**
   * Bound to the session making this request. A device left on an old (e.g. expired)
   * session of the same browser is not pushed to; re-registering re-binds it.
   */
  currentSession: boolean;
};

/** `GET /push/config`: null when the server has no VAPID keys. */
export type PushConfig = {
  webPush: { vapidPublicKey: string } | null;
};
