"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { ApiError } from "@kb/api-client";
import type { PublicNotification } from "@kb/shared";

import { useOptionalWorkspace } from "@/components/layout/workspace-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/message-toast";
import { useIsClient } from "@/hooks/use-is-client";
import { api } from "@/lib/api";
import {
  markNotificationReadQuietly,
  notificationDeepLink,
} from "@/lib/notifications";
import { cn } from "@/lib/utils";

const PANEL_WIDTH = 320;
const PANEL_GAP = 6;

type UnreadResult = { count: number; authed: boolean | null };

/** Unread count; never throws. `authed: null` = unknown (non-401 error, keep current state). */
async function fetchUnread(): Promise<UnreadResult> {
  try {
    const res = await api.unreadNotificationCount();
    return { count: res.count, authed: true };
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      return { count: 0, authed: false };
    }
    // Soft-fail on mount; don't toast spam before session is ready.
    return { count: 0, authed: null };
  }
}

function formatBadge(count: number): string {
  return count > 99 ? "99+" : String(count);
}

type PanelCoords = { top: number; left: number };

type NotificationsMenuProps = {
  className?: string;
  /** Align dropdown to the right edge of the trigger (default). */
  align?: "start" | "end";
};

export function NotificationsMenu({
  className,
  align = "end",
}: NotificationsMenuProps) {
  const router = useRouter();
  const workspace = useOptionalWorkspace();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<PanelCoords | null>(null);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<PublicNotification[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [authed, setAuthed] = useState(true);
  const mounted = useIsClient();

  const updateCoords = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = Math.min(PANEL_WIDTH, window.innerWidth - 16);
    let left =
      align === "end" ? rect.right - width : rect.left;
    left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
    const top = rect.bottom + PANEL_GAP;
    setCoords({ top, left });
  }, [align]);

  function applyUnread(result: UnreadResult) {
    setUnread(result.count);
    if (result.authed !== null) setAuthed(result.authed);
  }

  async function refreshUnread() {
    applyUnread(await fetchUnread());
  }

  async function loadList() {
    setListLoading(true);
    try {
      const res = await api.listNotifications({ limit: 20 });
      setItems(res.notifications);
      setAuthed(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthed(false);
        setItems([]);
        return;
      }
      setItems([]);
      toast.error(
        err instanceof ApiError ? err.message || "加载通知失败" : "加载通知失败",
      );
    } finally {
      setListLoading(false);
    }
  }

  // Badge on mount; state is only set after the request resolves.
  useEffect(() => {
    let cancelled = false;
    void fetchUnread().then((result) => {
      if (!cancelled) applyUnread(result);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  /** Open: position + load in the click handler, not in an effect (react-hooks/set-state-in-effect). */
  function toggleOpen() {
    if (open) {
      setOpen(false);
      return;
    }
    updateCoords();
    setOpen(true);
    void loadList();
    void refreshUnread();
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

  async function onMarkAll() {
    try {
      await api.markAllNotificationsRead();
      setItems((prev) =>
        prev.map((n) => ({
          ...n,
          readAt: n.readAt ?? new Date().toISOString(),
        })),
      );
      setUnread(0);
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message || "标记失败" : "标记失败",
      );
    }
  }

  async function onSelect(item: PublicNotification) {
    if (await markNotificationReadQuietly(item)) {
      setItems((prev) =>
        prev.map((n) =>
          n.id === item.id
            ? { ...n, readAt: n.readAt ?? new Date().toISOString() }
            : n,
        ),
      );
      setUnread((c) => Math.max(0, c - 1));
    }

    setOpen(false);

    const link = notificationDeepLink(item.payload);
    if (!link) return;

    const spaceId =
      typeof item.payload.spaceId === "string" ? item.payload.spaceId : null;
    const pageId =
      typeof item.payload.pageId === "string" ? item.payload.pageId : null;

    if (
      workspace &&
      spaceId &&
      pageId &&
      workspace.spaceId === spaceId
    ) {
      workspace.selectPage(pageId);
      return;
    }

    router.push(link);
  }

  const panel =
    open && mounted && coords
      ? createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label="通知列表"
            style={{
              position: "fixed",
              top: coords.top,
              left: coords.left,
              width: Math.min(PANEL_WIDTH, typeof window !== "undefined" ? window.innerWidth - 16 : PANEL_WIDTH),
            }}
            className="z-[100] overflow-hidden rounded-xl border border-border/80 bg-popover shadow-md"
          >
            <div className="flex items-center justify-between border-b border-border/80 px-3 py-2">
              <span className="text-[13px] font-semibold">通知</span>
              <Button
                variant="ghost"
                size="xs"
                className="h-7 px-2 text-[12px]"
                disabled={!authed || unread === 0}
                onClick={() => void onMarkAll()}
              >
                全部已读
              </Button>
            </div>

            {!authed ? (
              <p className="px-3 py-4 text-[13px] text-muted-foreground">
                登录后可查看站内通知。
              </p>
            ) : listLoading && items.length === 0 ? (
              <p className="px-3 py-4 text-[13px] text-muted-foreground">
                加载中…
              </p>
            ) : items.length === 0 ? (
              <p className="px-3 py-4 text-[13px] text-muted-foreground">
                暂无通知。评论与 @ 接入后会出现在这里。
              </p>
            ) : (
              <ul className="max-h-72 overflow-auto py-1">
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={cn(
                        "flex w-full flex-col gap-0.5 px-3 py-2.5 text-left hover:bg-muted/80",
                        !item.readAt && "bg-muted/40",
                      )}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => void onSelect(item)}
                    >
                      <span className="truncate text-[13px] font-medium">
                        {item.title}
                      </span>
                      {item.body ? (
                        <span className="line-clamp-2 text-[12px] text-muted-foreground">
                          {item.body}
                        </span>
                      ) : null}
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(item.createdAt).toLocaleString()}
                        {!item.readAt ? " · 未读" : ""}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>,
          document.body,
        )
      : null;

  return (
    <div className={cn("relative", className)}>
      <Button
        ref={triggerRef}
        variant="ghost"
        size="icon-sm"
        className="relative rounded-lg"
        aria-label="通知"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={toggleOpen}
      >
        <Bell className="size-4" />
        {unread > 0 ? (
          <Badge className="absolute -top-0.5 -right-0.5 h-4 min-w-4 rounded-full px-1 text-[10px]">
            {formatBadge(unread)}
          </Badge>
        ) : null}
      </Button>
      {panel}
    </div>
  );
}
