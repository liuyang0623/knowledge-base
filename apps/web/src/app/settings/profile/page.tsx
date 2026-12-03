"use client";

import Link from "next/link";
import { FormEvent, useEffect, useRef, useState } from "react";
import { ApiError } from "@kb/api-client";
import type { PublicUser } from "@kb/shared";

import { UserMenu } from "@/components/layout/user-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/message-toast";
import { api } from "@/lib/api";
import { avatarFileError, emitMeUpdated, uploadAvatar } from "@/lib/profile";
import { initialOf } from "@/lib/user-initial";

function errorMessage(err: unknown, fallback: string) {
  if (err instanceof ApiError) return err.message || fallback;
  if (err instanceof Error) return err.message || fallback;
  return fallback;
}

export default function ProfileSettingsPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await api.me();
        if (cancelled) return;
        setUser(res.user);
        setName(res.user.displayName);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          window.location.replace("/login?next=/settings/profile");
          return;
        }
        toast.error(errorMessage(err, "加载失败"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function applyUser(next: PublicUser) {
    setUser(next);
    emitMeUpdated(next);
  }

  const trimmed = name.trim();
  const nameChanged = user !== null && trimmed !== user.displayName;
  const nameValid = trimmed.length >= 1 && trimmed.length <= 64;

  async function onSaveName(e: FormEvent) {
    e.preventDefault();
    if (!nameChanged || !nameValid || saving) return;
    setSaving(true);
    try {
      const res = await api.updateProfile({ displayName: trimmed });
      applyUser(res.user);
      setName(res.user.displayName);
      toast.success("昵称已更新");
    } catch (err) {
      toast.error(errorMessage(err, "保存失败"));
    } finally {
      setSaving(false);
    }
  }

  async function onPickFile(file: File | undefined) {
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (!file) return;
    const problem = avatarFileError(file);
    if (problem) {
      toast.error(problem);
      return;
    }
    setUploading(true);
    try {
      applyUser(await uploadAvatar(file));
      toast.success("头像已更新");
    } catch (err) {
      toast.error(errorMessage(err, "头像上传失败"));
    } finally {
      setUploading(false);
    }
  }

  async function confirmRemove() {
    setRemoving(true);
    try {
      const res = await api.removeAvatar();
      applyUser(res.user);
      setRemoveOpen(false);
      toast.success("已移除自定义头像");
    } catch (err) {
      setRemoveOpen(false);
      toast.error(errorMessage(err, "移除失败"));
    } finally {
      setRemoving(false);
    }
  }

  // Only a custom (uploaded) avatar can be removed; a GitHub avatar is external.
  const hasCustomAvatar = Boolean(user?.avatarUrl?.startsWith("/api/"));

  return (
    <div className="mx-auto min-h-dvh max-w-lg px-4 py-8">
      <div className="mb-6 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-muted-foreground">
            <Link href="/" className="hover:text-foreground">
              首页
            </Link>
            <span className="mx-1">/</span>
            设置
          </p>
          <h1 className="mt-1 text-xl font-semibold tracking-tight">个人资料</h1>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href="/"
            className="inline-flex h-7 items-center rounded-lg px-2.5 text-[0.8rem] font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            返回
          </Link>
          <UserMenu />
        </div>
      </div>

      {!user ? (
        <p className="text-sm text-muted-foreground">加载中…</p>
      ) : (
        <div className="space-y-4 rounded-xl border border-border/80 bg-card/80 p-4">
          <div className="flex items-center gap-4">
            <Avatar className="size-16">
              {user.avatarUrl ? (
                <AvatarImage src={user.avatarUrl} alt="" />
              ) : null}
              <AvatarFallback className="text-xl">
                {initialOf(user.displayName)}
              </AvatarFallback>
            </Avatar>
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {uploading ? "上传中…" : "上传头像"}
                </Button>
                {hasCustomAvatar ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={uploading}
                    onClick={() => setRemoveOpen(true)}
                  >
                    移除
                  </Button>
                ) : null}
              </div>
              <p className="text-xs text-muted-foreground">
                JPEG / PNG / WebP，不超过 2 MB
              </p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => void onPickFile(e.target.files?.[0])}
            />
          </div>

          <div className="h-px bg-border/80" />

          <form onSubmit={(e) => void onSaveName(e)} className="flex flex-col gap-2">
            <label htmlFor="displayName" className="text-sm font-medium">
              昵称
            </label>
            <div className="flex gap-2">
              <Input
                id="displayName"
                value={name}
                maxLength={64}
                disabled={saving}
                onChange={(e) => setName(e.target.value)}
              />
              <Button type="submit" disabled={!nameChanged || !nameValid || saving}>
                {saving ? "保存中…" : "保存"}
              </Button>
            </div>
          </form>

          <div className="h-px bg-border/80" />

          <div>
            <p className="text-sm font-medium">邮箱</p>
            <p className="mt-0.5 text-sm text-muted-foreground">{user.email}</p>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={removeOpen}
        title="移除头像？"
        description="移除后将显示 GitHub 头像（如有）或昵称首字母。"
        confirmLabel="移除"
        destructive
        pending={removing}
        onConfirm={() => void confirmRemove()}
        onOpenChange={setRemoveOpen}
      />
    </div>
  );
}
