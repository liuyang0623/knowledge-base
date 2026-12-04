"use client";

import { ApiError } from "@kb/api-client";
import type { PublicPushDevice } from "@kb/shared";

import { api } from "@/lib/api";

/** Device id returned by POST /push/devices for this browser (T-110). */
const DEVICE_ID_KEY = "kb.pushDeviceId";

export type WebPushSupport =
  | { ok: true }
  | { ok: false; reason: "unsupported" | "native-shell" | "denied" };

type CapacitorWindow = Window & {
  Capacitor?: { isNativePlatform?: () => boolean };
};

/** Browser-side capability check. Server config (`webPush: null`) is checked separately. */
export function detectWebPushSupport(): WebPushSupport {
  if (typeof window === "undefined") return { ok: false, reason: "unsupported" };
  if ((window as CapacitorWindow).Capacitor?.isNativePlatform?.()) {
    return { ok: false, reason: "native-shell" };
  }
  if (
    !("serviceWorker" in navigator) ||
    !("PushManager" in window) ||
    !("Notification" in window)
  ) {
    return { ok: false, reason: "unsupported" };
  }
  if (Notification.permission === "denied") return { ok: false, reason: "denied" };
  return { ok: true };
}

export class PushPermissionDeniedError extends Error {
  constructor() {
    super("Notification permission denied");
    this.name = "PushPermissionDeniedError";
  }
}

function base64UrlToUint8Array(value: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const raw = atob((value + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const reg = await navigator.serviceWorker.register("/sw.js", {
    scope: "/",
    updateViaCache: "none",
  });
  await navigator.serviceWorker.ready;
  return reg;
}

async function currentSubscription(): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.getRegistration("/");
  return reg ? reg.pushManager.getSubscription() : null;
}

function storedDeviceId(): string | null {
  try {
    return localStorage.getItem(DEVICE_ID_KEY);
  } catch {
    return null;
  }
}

function storeDeviceId(id: string | null) {
  try {
    if (id) localStorage.setItem(DEVICE_ID_KEY, id);
    else localStorage.removeItem(DEVICE_ID_KEY);
  } catch {
    // Private mode etc.: subscription still works, status check just reports "not subscribed".
  }
}

/**
 * Ask permission, subscribe this browser and register it with the API.
 * Throws `PushPermissionDeniedError` when the user does not allow notifications.
 */
export async function subscribeThisBrowser(vapidPublicKey: string): Promise<PublicPushDevice> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new PushPermissionDeniedError();

  const reg = await registration();
  const serverKey = base64UrlToUint8Array(vapidPublicKey);
  let sub = await reg.pushManager.getSubscription();
  if (sub && !sameKey(sub.options.applicationServerKey, serverKey)) {
    // Server rotated its VAPID keys: the old subscription only accepts pushes signed
    // with the old key, so drop it (and its device row) and subscribe again.
    await sub.unsubscribe().catch(() => false);
    await deleteStoredDevice();
    sub = null;
  }
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: serverKey,
    });
  }
  const json = sub.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    throw new Error("Invalid push subscription");
  }
  const { device } = await api.registerPushDevice({
    platform: "web",
    provider: "webpush",
    token: json.endpoint,
    keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
  });
  storeDeviceId(device.id);
  return device;
}

function sameKey(current: ArrayBuffer | null, expected: Uint8Array): boolean {
  if (!current) return false;
  const a = new Uint8Array(current);
  return a.length === expected.length && a.every((b, i) => b === expected[i]);
}

/** Delete the device row registered from this browser (404 = already gone). */
async function deleteStoredDevice(): Promise<void> {
  const id = storedDeviceId();
  if (id) {
    try {
      await api.deletePushDevice(id);
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 404)) throw err;
    }
  }
  storeDeviceId(null);
}

/** Unsubscribe this browser and delete its device row. */
export async function unsubscribeThisBrowser(): Promise<void> {
  const sub = await currentSubscription().catch(() => null);
  await sub?.unsubscribe().catch(() => false);
  await deleteStoredDevice();
}

/**
 * Subscribed here *and* the stored device id is an active device bound to the current
 * login session. A device left on an expired session is skipped by the worker, so it
 * counts as "not subscribed" and the page offers to re-register (which re-binds it).
 */
export async function isThisBrowserSubscribed(devices: PublicPushDevice[]): Promise<boolean> {
  const id = storedDeviceId();
  if (!id) return false;
  const sub = await currentSubscription().catch(() => null);
  if (!sub) return false;
  return devices.some((d) => d.id === id && !d.disabled && d.currentSession);
}
