"use client";

import { useEffect, useState } from "react";
import { ApiError } from "@kb/api-client";
import type { PageVersionDetail, PageVersionSummary } from "@kb/shared";

import { PageBodyEditor } from "@/components/layout/page-body-editor";
import { useOptionalWorkspace } from "@/components/layout/workspace-context";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "@/components/ui/message-toast";
import { UserAvatar } from "@/components/ui/user-avatar";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

type VersionsPanelProps = {
  active?: boolean;
  className?: string;
};

export function VersionsPanel({ active = true, className }: VersionsPanelProps) {
  const workspace = useOptionalWorkspace();
  const pageId = workspace?.activePageId ?? null;
  const [items, setItems] = useState<PageVersionSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [listEpoch, setListEpoch] = useState(0);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [preview, setPreview] = useState<PageVersionDetail | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [restoring, setRestoring] = useState(false);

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
        const res = await api.listPageVersions(pageId);
        if (!cancelled) setItems(res.versions);
      } catch (err) {
        if (cancelled) return;
        setItems([]);
        toast.error(err instanceof ApiError ? err.message || "加载版本失败" : "加载版本失败");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [active, pageId, listEpoch]);

  const openPreview = async (versionId: string) => {
    if (!pageId) return;
    setPreviewOpen(true);
    setPreview(null);
    setPreviewLoading(true);
    try {
      const res = await api.getPageVersion(pageId, versionId);
      setPreview(res.version);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message || "加载版本预览失败" : "加载版本预览失败");
      setPreviewOpen(false);
    } finally {
      setPreviewLoading(false);
    }
  };

  const onConfirmRestore = async () => {
    if (!pageId || !preview || !workspace) return;
    setRestoring(true);
    setConfirmOpen(false);
    try {
      const res = await api.restorePageVersion(pageId, preview.id);
      workspace.applyRestoredPage(res.page);
      setPreviewOpen(false);
      setPreview(null);
      setListEpoch((n) => n + 1);
      toast.success("已回滚到该版本");
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message || "回滚失败" : "回滚失败");
    } finally {
      setRestoring(false);
    }
  };

  if (!workspace) {
    return (
      <p className={cn("text-sm text-muted-foreground", className)}>登录工作区后可查看版本历史。</p>
    );
  }

  if (!pageId) {
    return (
      <p className={cn("text-sm text-muted-foreground", className)}>选择一个页面以查看版本。</p>
    );
  }

  return (
    <>
      <div className={cn("space-y-2 text-sm", className)}>
        {workspace.activePage ? (
          <div className="rounded-xl border border-border/80 bg-card/80 px-3 py-2">
            <div className="font-medium">当前</div>
            <div className="text-xs text-muted-foreground">
              {workspace.activePage.updatedAt
                ? new Date(workspace.activePage.updatedAt).toLocaleString()
                : "—"}
            </div>
          </div>
        ) : null}

        {loading ? (
          <p className="text-sm text-muted-foreground">加载中…</p>
        ) : items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            暂无版本快照。保存正文或发布页面后会出现在此。
          </p>
        ) : (
          <ul className="space-y-2">
            {items.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  className="w-full rounded-xl border border-border/80 bg-card/60 px-3 py-2 text-left hover:bg-muted/50"
                  onClick={() => void openPreview(item.id)}
                >
                  <div className="font-medium truncate">{item.title}</div>
                  <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <UserAvatar
                      name={item.createdBy.displayName}
                      avatarUrl={item.createdBy.avatarUrl}
                      size="xs"
                    />
                    <span className="truncate">
                      {item.createdBy.displayName} · {new Date(item.updatedAt).toLocaleString()}
                    </span>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Dialog
        open={previewOpen}
        onOpenChange={(open) => {
          if (restoring) return;
          setPreviewOpen(open);
          if (!open) setPreview(null);
        }}
      >
        <DialogContent
          className="flex max-h-[85dvh] w-[min(100%-1.5rem,42rem)] flex-col gap-0 overflow-hidden p-0"
          showCloseButton
        >
          <DialogHeader className="border-b border-border/80 px-5 py-4">
            <DialogTitle>版本预览</DialogTitle>
            <DialogDescription>
              {preview
                ? `${new Date(preview.updatedAt).toLocaleString()} · ${preview.createdBy.displayName}`
                : previewLoading
                  ? "加载中…"
                  : "只读"}
            </DialogDescription>
          </DialogHeader>
          <ScrollArea className="min-h-0 flex-1 px-2">
            {previewLoading && !preview ? (
              <p className="px-4 py-6 text-sm text-muted-foreground">加载中…</p>
            ) : preview ? (
              <PageBodyEditor
                pageId={preview.pageId}
                spaceId={workspace.spaceId}
                title={preview.title}
                contentJson={preview.contentJson}
                editable={false}
                meta="历史版本 · 只读"
                compact
              />
            ) : null}
          </ScrollArea>
          <div className="flex justify-end gap-2 border-t border-border/80 px-4 py-3">
            {workspace.canEdit && preview ? (
              <Button
                variant="destructive"
                disabled={restoring}
                onClick={() => setConfirmOpen(true)}
              >
                回滚到此版本
              </Button>
            ) : null}
            <Button variant="secondary" disabled={restoring} onClick={() => setPreviewOpen(false)}>
              关闭
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="回滚到此版本？"
        description="将用该历史快照覆盖当前标题与正文，并生成新的版本记录（当前内容也会保留为一条版本）。此操作不可撤销为「无痕迹」，但可再回滚到其他版本。"
        confirmLabel="回滚"
        destructive
        pending={restoring}
        onConfirm={() => void onConfirmRestore()}
      />
    </>
  );
}
