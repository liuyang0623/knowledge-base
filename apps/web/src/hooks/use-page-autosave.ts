"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ApiError } from "@kb/api-client";
import type { JSONContent } from "@kb/editor";
import { api } from "@/lib/api";
import { toast } from "@/components/ui/message-toast";
import {
  autosaveStatusLabel,
  createAutosaveController,
  type AutosaveStatus,
  type PendingPatch,
} from "@/hooks/page-autosave-logic";

export type { AutosaveStatus };
export { autosaveStatusLabel };

type UsePageAutosaveOptions = {
  pageId: string | null;
  enabled: boolean;
  debounceMs?: number;
  onSaved?: (patch: PendingPatch) => void;
};

type Controller = ReturnType<typeof createAutosaveController>;

async function savePage(pageId: string, patch: PendingPatch): Promise<void> {
  await api.updatePage(pageId, {
    ...(patch.title !== undefined ? { title: patch.title } : {}),
    ...(patch.contentJson !== undefined
      ? { contentJson: patch.contentJson }
      : {}),
  });
}

function errorMessage(err: unknown): string {
  if (err instanceof ApiError && err.message) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return "自动保存失败，可重试";
}

function createController(
  onStatus: (status: AutosaveStatus) => void,
  onSavedRef: { current: UsePageAutosaveOptions["onSaved"] },
): Controller {
  return createAutosaveController({
    save: async (id, patch) => {
      try {
        await savePage(id, patch);
      } catch (err) {
        throw new Error(errorMessage(err));
      }
    },
    onStatus,
    onSaved: (patch) => onSavedRef.current?.(patch),
    onErrorMessage: (message) => toast.error(message),
    toastMinIntervalMs: 3000,
  });
}

export function usePageAutosave({
  pageId,
  enabled,
  debounceMs = 800,
  onSaved,
}: UsePageAutosaveOptions) {
  // Status is tagged with the page it belongs to; switching page or disabling derives
  // "idle" (no setState in effects), and late callbacks from an old page are ignored.
  const [statusState, setStatusState] = useState<{
    pageId: string | null;
    status: AutosaveStatus;
  }>({ pageId: null, status: "idle" });
  const status: AutosaveStatus =
    enabled && statusState.pageId === pageId ? statusState.status : "idle";

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pageIdRef = useRef(pageId);
  const enabledRef = useRef(enabled);
  const onSavedRef = useRef(onSaved);
  const ctrlRef = useRef<Controller | null>(null);

  // Written after commit (not during render); layout effects run before the effects below.
  useLayoutEffect(() => {
    pageIdRef.current = pageId;
    enabledRef.current = enabled;
    onSavedRef.current = onSaved;
  });

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  // One controller per pageId so in-flight drain cannot write another page's draft.
  useEffect(() => {
    const activeId = pageId;
    const ctrl = createController(
      (next) => setStatusState({ pageId: activeId, status: next }),
      onSavedRef,
    );
    ctrl.setEnabled(enabledRef.current);
    ctrlRef.current = ctrl;

    return () => {
      clearTimer();
      const snapshot = ctrl.takePending();
      ctrlRef.current = null;
      if (!activeId || !snapshot || !enabledRef.current) return;
      void ctrl.persistDirect(activeId, snapshot).catch(() => {
        // toast already emitted on failure
      });
    };
  }, [pageId, clearTimer]);

  useEffect(() => {
    const ctrl = ctrlRef.current;
    if (!ctrl) return;
    ctrl.setEnabled(enabled);
    // Status reads as "idle" while disabled (derived above).
    if (!enabled) clearTimer();
  }, [enabled, clearTimer, pageId]);

  const schedule = useCallback(() => {
    const id = pageIdRef.current;
    const ctrl = ctrlRef.current;
    if (!id || !enabledRef.current || !ctrl) return;
    clearTimer();
    timerRef.current = setTimeout(() => {
      void ctrl.flush(id);
    }, debounceMs);
  }, [clearTimer, debounceMs]);

  const queueTitle = useCallback(
    (title: string) => {
      const id = pageIdRef.current;
      const ctrl = ctrlRef.current;
      if (!enabledRef.current || !id || !ctrl) return;
      ctrl.queue(id, { title });
      if (!ctrl.isSaving()) schedule();
    },
    [schedule],
  );

  const queueContent = useCallback(
    (contentJson: JSONContent) => {
      const id = pageIdRef.current;
      const ctrl = ctrlRef.current;
      if (!enabledRef.current || !id || !ctrl) return;
      ctrl.queue(id, { contentJson });
      if (!ctrl.isSaving()) schedule();
    },
    [schedule],
  );

  const flush = useCallback(async () => {
    const id = pageIdRef.current;
    const ctrl = ctrlRef.current;
    if (!id || !enabledRef.current || !ctrl) return;
    clearTimer();
    await ctrl.flush(id);
  }, [clearTimer]);

  const retry = useCallback(() => {
    void flush();
  }, [flush]);

  useEffect(() => {
    const onOnline = () => {
      const id = pageIdRef.current;
      const ctrl = ctrlRef.current;
      if (!id || !enabledRef.current || !ctrl) return;
      if (ctrl.getStatus() === "error" || ctrl.getPending()) {
        clearTimer();
        void ctrl.flush(id);
      }
    };
    window.addEventListener("online", onOnline);
    return () => window.removeEventListener("online", onOnline);
  }, [clearTimer, pageId]);

  return { status, queueTitle, queueContent, flush, retry };
}
