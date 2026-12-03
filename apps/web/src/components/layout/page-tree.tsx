"use client";

import { useMemo, useState } from "react";
import { FileText, MoreHorizontal, Plus } from "lucide-react";
import type { PageSummary } from "@kb/shared";

import { CreatePageDialog } from "@/components/layout/create-page-dialog";
import { MovePageDialog } from "@/components/layout/move-page-dialog";
import { useOptionalWorkspace } from "@/components/layout/workspace-context";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { buildPageTreeRows } from "@/lib/page-tree";
import { cn } from "@/lib/utils";

export function PageTree() {
  const workspace = useOptionalWorkspace();
  const [createOpen, setCreateOpen] = useState(false);
  const [movingPage, setMovingPage] = useState<PageSummary | null>(null);

  const rows = useMemo(() => {
    if (!workspace) return [];
    return buildPageTreeRows(workspace.pages);
  }, [workspace]);

  const activePageId = workspace?.activePageId ?? null;
  const onSelectPage = workspace?.selectPage ?? (() => undefined);
  const canEdit = workspace?.canEdit ?? false;
  const spaceLabel = workspace?.spaceName;

  return (
    <aside className="kb-glass flex w-[248px] shrink-0 flex-col border-r border-border/80">
      <div className="flex items-center justify-between px-3 pt-3 pb-1">
        <span className="truncate px-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
          {spaceLabel ? spaceLabel : "页面"}
        </span>
        {canEdit ? (
          <Button
            variant="ghost"
            size="icon-sm"
            className="rounded-lg text-primary"
            aria-label="新建页面"
            onClick={() => setCreateOpen(true)}
          >
            <Plus className="size-4" />
          </Button>
        ) : null}
      </div>
      <ScrollArea className="flex-1 px-2 pb-3">
        {workspace?.loading ? (
          <p className="px-2 py-3 text-[12px] text-muted-foreground">加载中…</p>
        ) : rows.length === 0 ? (
          <p className="px-2 py-3 text-[12px] text-muted-foreground">
            暂无页面
            {canEdit ? "，点击右上角新建" : ""}
          </p>
        ) : (
          <ul className="space-y-0.5">
            {rows.map(({ page, depth }) => {
              const active = page.id === activePageId;
              return (
                <li key={page.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => onSelectPage(page.id)}
                    className={cn(
                      "flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-[13px] transition-colors",
                      active
                        ? "bg-accent font-medium text-accent-foreground"
                        : "text-sidebar-foreground hover:bg-muted",
                    )}
                    style={{ paddingLeft: 8 + depth * 12 }}
                  >
                    <FileText
                      className={cn(
                        "size-3.5 shrink-0",
                        active ? "opacity-100" : "opacity-45",
                      )}
                    />
                    <span className="truncate">{page.title}</span>
                  </button>
                  {canEdit ? (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`移动「${page.title}」`}
                      className="absolute top-1/2 right-1 size-6 -translate-y-1/2 rounded-md opacity-0 group-focus-within:opacity-100 group-hover:opacity-100"
                      onClick={() => setMovingPage(page)}
                    >
                      <MoreHorizontal className="size-3.5" />
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </ScrollArea>

      {canEdit && workspace ? (
        <MovePageDialog
          page={movingPage}
          onOpenChange={(open) => {
            if (!open) setMovingPage(null);
          }}
        />
      ) : null}
      {canEdit && workspace ? (
        <CreatePageDialog
          open={createOpen}
          pending={workspace.creating}
          onOpenChange={setCreateOpen}
          onSubmit={async (title) => {
            await workspace.createRootPage(title);
          }}
        />
      ) : null}
    </aside>
  );
}
