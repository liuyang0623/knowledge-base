"use client";

import { useMemo } from "react";
import { ArrowDown, ArrowUp, CornerLeftUp, FileText } from "lucide-react";
import type { PageSummary } from "@kb/shared";

import { useWorkspace } from "@/components/layout/workspace-context";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { buildPageTreeRows, getDescendantIds, getSiblings } from "@/lib/page-tree";
import { cn } from "@/lib/utils";

type MovePageDialogProps = {
  page: PageSummary | null;
  onOpenChange: (open: boolean) => void;
};

/** 上移 / 下移 / 移动到… — all in one dialog so it works on touch and is not clipped by scroll areas. */
export function MovePageDialog({ page, onOpenChange }: MovePageDialogProps) {
  const { pages, movePage, moving } = useWorkspace();

  const siblings = useMemo(
    () => (page ? getSiblings(pages, page) : []),
    [pages, page],
  );
  const position = page ? siblings.findIndex((s) => s.id === page.id) : -1;

  const candidates = useMemo(() => {
    if (!page) return [];
    const blocked = getDescendantIds(pages, page.id);
    blocked.add(page.id);
    return buildPageTreeRows(pages).filter((r) => !blocked.has(r.page.id));
  }, [pages, page]);

  async function run(parentId: string | null, index?: number) {
    if (!page || moving) return;
    try {
      await movePage(page.id, parentId, index);
      onOpenChange(false);
    } catch {
      // movePage already toasts
    }
  }

  return (
    <Dialog
      open={page !== null}
      onOpenChange={(next) => {
        if (!next && moving) return;
        onOpenChange(next);
      }}
    >
      <DialogContent className="gap-0 overflow-hidden rounded-[14px] p-0 sm:max-w-[24rem]">
        <DialogHeader className="gap-2 px-5 pt-5 pr-12 pb-3">
          <DialogTitle className="truncate text-[17px] font-semibold tracking-tight">
            移动「{page?.title}」
          </DialogTitle>
          <DialogDescription className="text-[13px] text-[#86868B]">
            调整同级顺序，或移动到其他页面之下。
          </DialogDescription>
        </DialogHeader>
        <div className="flex gap-2 px-5 pb-3">
          <Button
            variant="secondary"
            className="flex-1 rounded-[10px]"
            disabled={moving || position <= 0}
            onClick={() => void run(page?.parentId ?? null, position - 1)}
          >
            <ArrowUp className="size-4" />
            上移
          </Button>
          <Button
            variant="secondary"
            className="flex-1 rounded-[10px]"
            disabled={moving || position < 0 || position >= siblings.length - 1}
            onClick={() => void run(page?.parentId ?? null, position + 1)}
          >
            <ArrowDown className="size-4" />
            下移
          </Button>
        </div>
        <div className="border-t border-black/6 px-5 pt-3 pb-1 text-[12px] font-medium text-muted-foreground dark:border-white/8">
          移动到…
        </div>
        <ul className="max-h-[40vh] overflow-y-auto px-3 pb-3">
          <li>
            <button
              type="button"
              disabled={moving || page?.parentId == null}
              onClick={() => void run(null)}
              className="flex h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-[13px] hover:bg-muted disabled:opacity-40"
            >
              <CornerLeftUp className="size-3.5 shrink-0 opacity-60" />
              根级
            </button>
          </li>
          {candidates.map(({ page: target, depth }) => {
            const current = target.id === page?.parentId;
            return (
              <li key={target.id}>
                <button
                  type="button"
                  disabled={moving || current}
                  onClick={() => void run(target.id)}
                  className={cn(
                    "flex h-9 w-full items-center gap-2 rounded-lg px-2 text-left text-[13px] hover:bg-muted disabled:opacity-40",
                  )}
                  style={{ paddingLeft: 8 + depth * 12 }}
                >
                  <FileText className="size-3.5 shrink-0 opacity-45" />
                  <span className="truncate">{target.title}</span>
                  {current ? (
                    <span className="ml-auto text-[11px] text-muted-foreground">
                      当前父级
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
