"use client";

import { FormEvent, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

type CreatePageDialogProps = {
  open: boolean;
  pending?: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (title: string) => Promise<void>;
};

export function CreatePageDialog({
  open,
  pending = false,
  onOpenChange,
  onSubmit,
}: CreatePageDialogProps) {
  const [title, setTitle] = useState("");
  // Clear the input each time the dialog opens (adjust state during render, not in an effect).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setTitle("");
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || pending) return;
    try {
      await onSubmit(title);
      onOpenChange(false);
    } catch {
      // caller toasts
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && pending) return;
        onOpenChange(next);
      }}
    >
      <DialogContent
        showCloseButton={!pending}
        className="gap-0 overflow-hidden rounded-[14px] border-black/8 p-0 shadow-[0_16px_48px_rgba(0,0,0,0.18)] sm:max-w-[22rem]"
      >
        <form onSubmit={(e) => void handleSubmit(e)}>
          <DialogHeader className="gap-2 px-5 pt-5 pr-12 pb-4">
            <DialogTitle className="text-[17px] font-semibold tracking-tight">
              新建页面
            </DialogTitle>
            <DialogDescription className="text-[13px] leading-relaxed text-[#86868B]">
              将创建为根页面，之后可在管理页调整父级。
            </DialogDescription>
          </DialogHeader>
          <div className="px-5 pb-4">
            <Input
              autoFocus
              required
              maxLength={200}
              placeholder="页面标题"
              value={title}
              disabled={pending}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <DialogFooter className="gap-2 rounded-none border-t border-black/6 bg-[#F5F5F7]/80 px-4 py-3 dark:border-white/8 dark:bg-white/4">
            <Button
              type="submit"
              disabled={pending || !title.trim()}
              className="min-w-[4.5rem] rounded-[10px]"
            >
              {pending ? "创建中…" : "创建"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              className="min-w-[4.5rem] rounded-[10px]"
              onClick={() => onOpenChange(false)}
            >
              取消
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
