"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@kb/api-client";
import type { PublicNotificationPreferences } from "@kb/shared";

import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/message-toast";
import { useIsClient } from "@/hooks/use-is-client";
import { useKeyedResource } from "@/hooks/use-keyed-resource";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import {
  detectWebPushSupport,
  isThisBrowserSubscribed,
  PushPermissionDeniedError,
  subscribeThisBrowser,
  unsubscribeThisBrowser,
  type WebPushSupport,
} from "@/lib/web-push";

type PushState = {
  /** null ⇒ server has no VAPID keys. */
  vapidPublicKey: string | null;
  subscribedHere: boolean;
};

const UNSUPPORTED_TEXT: Record<Exclude<WebPushSupport, { ok: true }>["reason"], string> = {
  "native-shell": "App 内暂不支持浏览器通知，请在系统浏览器中开启。",
  unsupported: "当前浏览器不支持推送通知（iOS Safari 需先添加到主屏幕）。",
  denied: "通知权限已被拒绝，请在浏览器的网站设置中允许后刷新页面。",
};

function errorText(err: unknown, fallback: string) {
  if (err instanceof PushPermissionDeniedError) {
    return "已拒绝通知权限，可在浏览器设置中重新允许";
  }
  return err instanceof ApiError ? err.message : fallback;
}

function Switch({
  checked,
  disabled,
  label,
  onToggle,
}: {
  checked: boolean;
  disabled: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={onToggle}
      className={cn(
        "relative h-7 w-12 shrink-0 rounded-full transition-colors",
        checked ? "bg-primary" : "bg-muted",
        disabled && "opacity-60",
      )}
    >
      <span
        className={cn(
          "absolute top-0.5 size-6 rounded-full bg-background shadow transition-transform",
          checked ? "left-5" : "left-0.5",
        )}
      />
      <span className="sr-only">{label}</span>
    </button>
  );
}

export default function NotificationSettingsPage() {
  const router = useRouter();
  const isClient = useIsClient();
  const {
    data: prefs,
    loading,
    mutate: setPrefs,
  } = useKeyedResource<PublicNotificationPreferences>(
    "notification-preferences",
    async () => (await api.getNotificationPreferences()).preferences,
    {
      onError: (err) => {
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/login?next=/settings/notifications");
          return;
        }
        toast.error(err instanceof ApiError ? err.message : "加载失败");
      },
    },
  );
  const [saving, setSaving] = useState(false);
  // Re-read after permission prompts (Notification.permission may change).
  const [supportEpoch, setSupportEpoch] = useState(0);
  const support: WebPushSupport | null = isClient ? detectWebPushSupport() : null;

  const { data: push, mutate: setPush } = useKeyedResource<PushState>(
    isClient ? `push-state:${supportEpoch}` : null,
    async () => {
      const [config, devices] = await Promise.all([
        api.getPushConfig(),
        api.listPushDevices(),
      ]);
      const vapidPublicKey = config.webPush?.vapidPublicKey ?? null;
      const subscribedHere =
        vapidPublicKey !== null && detectWebPushSupport().ok
          ? await isThisBrowserSubscribed(devices.devices)
          : false;
      return { vapidPublicKey, subscribedHere };
    },
    {
      onError: (err) => {
        if (err instanceof ApiError && err.status === 401) return;
        toast.error(err instanceof ApiError ? err.message : "加载浏览器通知状态失败");
      },
    },
  );

  async function setEmailEnabled(email: boolean) {
    if (!prefs || saving || prefs.email === email) return;
    setSaving(true);
    try {
      const res = await api.updateNotificationPreferences({ email });
      setPrefs(res.preferences);
      toast.success(email ? "已开启邮件通知" : "已关闭邮件通知");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  /** Subscribe this browser; when `alsoEnablePref`, turn on the user-level switch too. */
  async function enableHere(alsoEnablePref: boolean) {
    if (!prefs || !push?.vapidPublicKey || saving) return;
    setSaving(true);
    try {
      await subscribeThisBrowser(push.vapidPublicKey);
      if (alsoEnablePref) {
        const res = await api.updateNotificationPreferences({ webPush: true });
        setPrefs(res.preferences);
      }
      setPush({ ...push, subscribedHere: true });
      toast.success("已在此浏览器开启通知");
    } catch (err) {
      toast.error(errorText(err, "开启失败"));
      setSupportEpoch((n) => n + 1);
    } finally {
      setSaving(false);
    }
  }

  async function disableWebPush() {
    if (!prefs || saving) return;
    setSaving(true);
    try {
      const res = await api.updateNotificationPreferences({ webPush: false });
      setPrefs(res.preferences);
      if (push) setPush({ ...push, subscribedHere: false });
      toast.success("已关闭浏览器通知");
    } catch (err) {
      toast.error(errorText(err, "保存失败"));
      setSaving(false);
      return;
    }
    try {
      await unsubscribeThisBrowser();
    } catch {
      // Preference is already off, so nothing is pushed; the stale row is harmless.
    } finally {
      setSaving(false);
    }
  }

  const pushUnavailable =
    support && !support.ok
      ? UNSUPPORTED_TEXT[support.reason]
      : push && push.vapidPublicKey === null
        ? "服务器未配置浏览器推送。"
        : null;
  const pushReady = Boolean(support?.ok && push?.vapidPublicKey);

  return (
    <div className="mx-auto min-h-dvh max-w-lg px-4 py-8">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">
            <Link href="/spaces" className="hover:text-foreground">
              空间
            </Link>
            <span className="mx-1">/</span>
            设置
          </p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight">
            通知偏好
          </h1>
        </div>
        <Link
          href="/spaces"
          className="inline-flex h-7 items-center rounded-lg px-2.5 text-[0.8rem] font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          返回
        </Link>
      </div>

      {loading || !prefs ? (
        <p className="text-sm text-muted-foreground">加载中…</p>
      ) : (
        <div className="space-y-4 rounded-xl border border-border/80 bg-card/80 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium">站内通知</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                始终开启，保证协作消息可达。
              </p>
            </div>
            <span className="shrink-0 rounded-md bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
              常开
            </span>
          </div>

          <div className="h-px bg-border/80" />

          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium">邮件通知</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                @ 与评论回复等事件的邮件投递（渠道上线后生效）。
              </p>
            </div>
            <Switch
              checked={prefs.email}
              disabled={saving}
              label={prefs.email ? "关闭邮件通知" : "开启邮件通知"}
              onToggle={() => void setEmailEnabled(!prefs.email)}
            />
          </div>

          <div className="h-px bg-border/80" />

          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium">浏览器通知</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                被 @ 或评论被回复时弹出系统通知；关闭后所有浏览器都不再推送。
              </p>
              {pushUnavailable ? (
                <p className="mt-1 text-xs text-muted-foreground">{pushUnavailable}</p>
              ) : prefs.webPush && push && !push.subscribedHere ? (
                <div className="mt-2 flex items-center gap-2">
                  <p className="text-xs text-muted-foreground">此浏览器尚未开启。</p>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={saving}
                    onClick={() => void enableHere(false)}
                  >
                    在此浏览器开启
                  </Button>
                </div>
              ) : null}
            </div>
            <Switch
              checked={prefs.webPush}
              // Turning off always works (stops all browsers); turning on needs support here.
              disabled={saving || (!prefs.webPush && !pushReady)}
              label={prefs.webPush ? "关闭浏览器通知" : "开启浏览器通知"}
              onToggle={() =>
                void (prefs.webPush ? disableWebPush() : enableHere(true))
              }
            />
          </div>
        </div>
      )}
    </div>
  );
}
