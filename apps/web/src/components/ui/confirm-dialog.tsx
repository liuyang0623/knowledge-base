"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type ConfirmDialogProps = {
  open: boolean;
  title: string;
  description: string;
  /** @deprecated Prefer close + toast.error; kept for rare in-dialog correction. */
  error?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Destructive styling for the confirm action (archive / remove / leave). */
  destructive?: boolean;
  pending?: boolean;
  pendingLabel?: string;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
};

/**
 * In-app confirmation dialog (Base UI Dialog + shadcn wrappers).
 * Prefer this over `window.confirm` / `alert` / `prompt`. See docs/WEB_UI.md.
 */
export function ConfirmDialog({
  open,
  title,
  description,
  error,
  confirmLabel = "确认",
  cancelLabel = "取消",
  destructive = false,
  pending = false,
  pendingLabel,
  onConfirm,
  onOpenChange,
}: ConfirmDialogProps) {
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
        <DialogHeader className="gap-2 px-5 pt-5 pr-12 pb-5">
          <DialogTitle className="text-[17px] font-semibold tracking-tight">
            {title}
          </DialogTitle>
          <DialogDescription className="text-[13px] leading-relaxed text-[#86868B]">
            {description}
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <p className="px-5 pb-3 text-[13px] text-[#FF3B30]" role="alert">
            {error}
          </p>
        ) : null}
        <DialogFooter className="gap-2 rounded-none border-t border-black/6 bg-[#F5F5F7]/80 px-4 py-3 dark:border-white/8 dark:bg-white/4">
          <Button
            variant={destructive ? "destructive" : "default"}
            disabled={pending}
            className="min-w-[4.5rem] rounded-[10px]"
            onClick={onConfirm}
          >
            {pending ? (pendingLabel ?? `${confirmLabel}中…`) : confirmLabel}
          </Button>
          <Button
            variant="secondary"
            disabled={pending}
            className="min-w-[4.5rem] rounded-[10px]"
            onClick={() => onOpenChange(false)}
          >
            {cancelLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
