"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiError } from "@kb/api-client";
import type { PublicUser } from "@kb/shared";
import { Bell, LogIn, LogOut, UserRound } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useIsClient } from "@/hooks/use-is-client";
import { api } from "@/lib/api";
import { ME_UPDATED_EVENT } from "@/lib/profile";
import { initialOf } from "@/lib/user-initial";
import { cn } from "@/lib/utils";

const PANEL_MIN_WIDTH = 200;
const PANEL_GAP = 6;

type PanelCoords = { top: number; left: number };

type UserMenuProps = {
  className?: string;
  align?: "start" | "end";
};

export function UserMenu({ className, align = "end" }: UserMenuProps) {
  const router = useRouter();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<PanelCoords | null>(null);
  const mounted = useIsClient();
  const [user, setUser] = useState<PublicUser | null>(null);
  const [authed, setAuthed] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await api.me();
        if (cancelled) return;
        setUser(res.user);
        setAuthed(true);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          setUser(null);
          setAuthed(false);
        } else {
          setUser(null);
          setAuthed(false);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Profile page edits (T-12) update the menu in place, no reload.
  useEffect(() => {
    function onMeUpdated(e: Event) {
      const next = (e as CustomEvent<PublicUser>).detail;
      if (!next) return;
      setUser(next);
      setAuthed(true);
    }
    window.addEventListener(ME_UPDATED_EVENT, onMeUpdated);
    return () => window.removeEventListener(ME_UPDATED_EVENT, onMeUpdated);
  }, []);

  const updateCoords = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = Math.min(PANEL_MIN_WIDTH + 40, window.innerWidth - 16);
    let left = align === "end" ? rect.right - width : rect.left;
    left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
    setCoords({ top: rect.bottom + PANEL_GAP, left });
  }, [align]);

  /** Position in the click handler, not in an effect (react-hooks/set-state-in-effect). */
  function toggleOpen() {
    if (open) {
      setOpen(false);
      return;
    }
    updateCoords();
    setOpen(true);
  }

  // While open: close on outside click / Escape, follow the trigger on resize / scroll.
  useEffect(() => {
    if (!open) return;

    function onDocPointer(e: MouseEvent) {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (panelRef.current?.contains(target)) return;
      setOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    function onReposition() {
      updateCoords();
    }
    document.addEventListener("mousedown", onDocPointer);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onReposition);
    window.addEventListener("scroll", onReposition, true);
    return () => {
      document.removeEventListener("mousedown", onDocPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onReposition);
      window.removeEventListener("scroll", onReposition, true);
    };
  }, [open, updateCoords]);

  async function onLogout() {
    setOpen(false);
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setUser(null);
    setAuthed(false);
    router.push("/login");
    router.refresh();
  }

  const panel =
    open && mounted && coords
      ? createPortal(
          <div
            ref={panelRef}
            role="menu"
            className="fixed z-[100] min-w-[12.5rem] overflow-hidden rounded-xl border border-border bg-popover py-1 text-popover-foreground shadow-lg"
            style={{ top: coords.top, left: coords.left, width: PANEL_MIN_WIDTH + 40 }}
          >
            {loading ? (
              <p className="px-3 py-2 text-xs text-muted-foreground">加载中…</p>
            ) : authed && user ? (
              <>
                <div className="border-b border-border/80 px-3 py-2">
                  <p className="truncate text-sm font-medium">{user.displayName}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {user.email}
                  </p>
                </div>
                <Link
                  href="/settings/profile"
                  role="menuitem"
                  className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-muted"
                  onClick={() => setOpen(false)}
                >
                  <UserRound className="size-3.5 text-muted-foreground" />
                  个人资料
                </Link>
                <Link
                  href="/settings/notifications"
                  role="menuitem"
                  className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-muted"
                  onClick={() => setOpen(false)}
                >
                  <Bell className="size-3.5 text-muted-foreground" />
                  通知设置
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted"
                  onClick={() => void onLogout()}
                >
                  <LogOut className="size-3.5 text-muted-foreground" />
                  登出
                </button>
              </>
            ) : (
              <Link
                href="/login"
                role="menuitem"
                className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-muted"
                onClick={() => setOpen(false)}
              >
                <LogIn className="size-3.5 text-muted-foreground" />
                登录
              </Link>
            )}
          </div>,
          document.body,
        )
      : null;

  return (
    <div className={cn("relative", className)}>
      <button
        ref={triggerRef}
        type="button"
        className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
        aria-label="用户菜单"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggleOpen}
      >
        <Avatar size="sm">
          {authed && user?.avatarUrl ? (
            <AvatarImage src={user.avatarUrl} alt="" />
          ) : null}
          <AvatarFallback className="bg-muted text-[11px]">
            {authed ? initialOf(user?.displayName) : "?"}
          </AvatarFallback>
        </Avatar>
      </button>
      {panel}
    </div>
  );
}
