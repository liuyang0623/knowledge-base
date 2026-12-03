"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "@kb/api-client";
import type { PublicNotificationPreferences } from "@kb/shared";

import { toast } from "@/components/ui/message-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

export default function NotificationSettingsPage() {
  const router = useRouter();
  const [prefs, setPrefs] = useState<PublicNotificationPreferences | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getNotificationPreferences();
      setPrefs(res.preferences);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.replace("/login?next=/settings/notifications");
        return;
      }
      toast.error(err instanceof ApiError ? err.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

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
            <button
              type="button"
              role="switch"
              aria-checked={prefs.email}
              disabled={saving}
              onClick={() => void setEmailEnabled(!prefs.email)}
              className={cn(
                "relative h-7 w-12 shrink-0 rounded-full transition-colors",
                prefs.email ? "bg-primary" : "bg-muted",
                saving && "opacity-60",
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 size-6 rounded-full bg-background shadow transition-transform",
                  prefs.email ? "left-5" : "left-0.5",
                )}
              />
              <span className="sr-only">
                {prefs.email ? "关闭邮件通知" : "开启邮件通知"}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
