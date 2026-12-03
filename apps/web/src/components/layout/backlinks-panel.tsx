"use client";

import { useEffect, useState } from "react";
import { ApiError } from "@kb/api-client";
import type { BacklinkItem } from "@kb/shared";

import { useOptionalWorkspace } from "@/components/layout/workspace-context";
import { toast } from "@/components/ui/message-toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

type BacklinksPanelProps = {
  /** When false, skip fetching (e.g. tab not visible). */
  active?: boolean;
  className?: string;
};

export function BacklinksPanel({
  active = true,
  className,
}: BacklinksPanelProps) {
  const workspace = useOptionalWorkspace();
  const pageId = workspace?.activePageId ?? null;
  const [items, setItems] = useState<BacklinkItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!active || !pageId) {
      setItems([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    void (async () => {
      try {
        const res = await api.listBacklinks(pageId);
        if (!cancelled) setItems(res.backlinks);
      } catch (err) {
        if (cancelled) return;
        setItems([]);
        toast.error(
          err instanceof ApiError ? err.message || "加载反向链接失败" : "加载反向链接失败",
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [active, pageId]);

  if (!workspace) {
    return (
      <p className={cn("text-sm text-muted-foreground", className)}>
        登录工作区后可查看指向当前页的反向链接。
      </p>
    );
  }

  if (!pageId) {
    return (
      <p className={cn("text-sm text-muted-foreground", className)}>
        选择一个页面以查看反向链接。
      </p>
    );
  }

  if (loading) {
    return (
      <p className={cn("text-sm text-muted-foreground", className)}>加载中…</p>
    );
  }

  if (items.length === 0) {
    return (
      <p className={cn("text-sm text-muted-foreground", className)}>
        暂无页面链接到这里。在其他页用 [[ 插入指向本页的链接并保存后，会出现在此列表。
      </p>
    );
  }

  return (
    <ul className={cn("space-y-2 text-sm", className)}>
      {items.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            className="w-full rounded-xl border border-border/80 bg-card/60 px-3 py-2 text-left hover:bg-muted/50"
            onClick={() => workspace.selectPage(item.id)}
          >
            <div className="font-medium">{item.title}</div>
            <div className="text-xs text-muted-foreground">
              {new Date(item.updatedAt).toLocaleString()}
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}
