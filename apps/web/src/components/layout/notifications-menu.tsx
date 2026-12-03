"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { ApiError } from "@kb/api-client";
import type { PublicNotification } from "@kb/shared";

import { useOptionalWorkspace } from "@/components/layout/workspace-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/message-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const PANEL_WIDTH = 320;
const PANEL_GAP = 6;

function deepLinkFromPayload(payload: Record<string, unknown>): string | null {
  if (typeof payload.href === "string" && payload.href.startsWith("/")) {
    return payload.href;
  }
  const spaceId = payload.spaceId;
  const pageId = payload.pageId;
  if (typeof spaceId === "string" && typeof pageId === "string") {
    return `/spaces/${spaceId}?page=${encodeURIComponent(pageId)}`;
  }
  if (typeof spaceId === "string") {
    return `/spaces/${spaceId}`;
  }
  return null;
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
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  function updateCoords() {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = Math.min(PANEL_WIDTH, window.innerWidth - 16);
    let left =
      align === "end" ? rect.right - width : rect.left;
    left = Math.max(8, Math.min(left, window.innerWidth - width - 8));
    const top = rect.bottom + PANEL_GAP;
    setCoords({ top, left });
  }

  async function refreshUnread() {
    try {
      const res = await api.unreadNotificationCount();
      setUnread(res.count);
      setAuthed(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthed(false);
        setUnread(0);
        return;
      }
      // Soft-fail on mount; don't toast spam before session is ready.
      setUnread(0);
    }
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

  useEffect(() => {
    void refreshUnread();
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      setCoords(null);
      return;
    }
    updateCoords();
  }, [open, align]);

  useEffect(() => {
    if (!open) return;

    void loadList();
    void refreshUnread();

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
  }, [open, align]);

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
    try {
      if (!item.readAt) {
        await api.markNotificationRead(item.id);
        setItems((prev) =>
          prev.map((n) =>
            n.id === item.id
              ? { ...n, readAt: n.readAt ?? new Date().toISOString() }
              : n,
          ),
        );
        setUnread((c) => Math.max(0, c - 1));
      }
    } catch (err) {
      toast.error(
        err instanceof ApiError ? err.message || "标记失败" : "标记失败",
      );
    }

    setOpen(false);

    const link = deepLinkFromPayload(item.payload);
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
        onClick={() => setOpen((v) => !v)}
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
