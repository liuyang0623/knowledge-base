"use client";

import { Toaster as SonnerToaster, toast as sonnerToast } from "sonner";
import { useTheme } from "@/components/theme-provider";
import { CircleAlert, CircleCheck, Info, X } from "lucide-react";

/**
 * Floating feedback via [sonner](https://sonner.emilkowal.ski) (shadcn toast stack).
 * Keep this API so pages call `toast.error(...)` without importing sonner directly.
 * Never dump action errors into page-body red paragraphs — see docs/WEB_UI.md.
 */
export const toast = {
  error: (message: string) =>
    sonnerToast.error(message, {
      icon: <CircleAlert className="size-4 text-[#FF3B30]" strokeWidth={2} />,
    }),
  success: (message: string) =>
    sonnerToast.success(message, {
      icon: <CircleCheck className="size-4 text-[#34C759]" strokeWidth={2} />,
    }),
  info: (message: string) =>
    sonnerToast.message(message, {
      icon: <Info className="size-4 text-[#007AFF]" strokeWidth={2} />,
    }),
  dismiss: sonnerToast.dismiss,
};

export function MessageToaster() {
  const { theme } = useTheme();

  return (
    <SonnerToaster
      theme={theme}
      position="top-center"
      gap={10}
      offset={16}
      duration={3600}
      visibleToasts={3}
      closeButton
      icons={{
        close: <X className="size-3.5" strokeWidth={2} />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "group flex w-[min(100vw-2rem,22rem)] items-start gap-3 rounded-[12px] border border-black/8 bg-white/92 px-3.5 py-3 text-[13px] leading-snug text-[#1D1D1F] shadow-[0_8px_30px_rgba(0,0,0,0.12)] backdrop-blur-xl dark:border-white/10 dark:bg-[#2C2C2E]/92 dark:text-white/90",
          title: "font-medium tracking-tight",
          description: "text-[#86868B] dark:text-white/55",
          icon: "mt-0.5 shrink-0",
          closeButton:
            "absolute -top-2 -right-2 flex size-5 items-center justify-center rounded-full border border-black/8 bg-white text-[#86868B] shadow-sm transition-colors hover:text-[#1D1D1F] dark:border-white/12 dark:bg-[#3A3A3C] dark:text-white/60 dark:hover:text-white",
        },
      }}
    />
  );
}
