import type { PushDevice } from "@prisma/client";
import { createWebPushSender } from "./web-push-sender.js";

/** What a push channel shows (T-110). Kept small: Web Push payloads cap at ~4 KB. */
export type PushMessage = {
  title: string;
  body: string;
  /** Site-relative path opened on click. */
  href: string;
  /** Same tag replaces the previous system notification (one per page). */
  tag: string;
};

export type PushSendResult =
  | { ok: true }
  | { ok: false; invalidSubscription: boolean; retryable: boolean; error: string };

/** One implementation per provider; App Push (T-201) adds apns / fcm. */
export interface PushSender {
  readonly provider: "webpush";
  readonly configured: boolean;
  send(device: PushDevice, message: PushMessage): Promise<PushSendResult>;
}

let override: PushSender | null = null;

/** Test hook — swap in an in-memory sender; `null` restores the real one. */
export function setPushSenderForTests(next: PushSender | null) {
  override = next;
}

export function getPushSender(): PushSender {
  // Built per call so env changes (VAPID keys) take effect without restart in tests.
  return override ?? createWebPushSender();
}
