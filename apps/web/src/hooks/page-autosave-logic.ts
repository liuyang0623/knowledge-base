import type { JSONContent } from "@kb/editor";

export type AutosaveStatus = "idle" | "saving" | "saved" | "error";

export type PendingPatch = {
  title?: string;
  contentJson?: JSONContent;
};

export function mergePending(
  base: PendingPatch | null | undefined,
  next: PendingPatch,
): PendingPatch {
  return {
    title: next.title !== undefined ? next.title : base?.title,
    contentJson:
      next.contentJson !== undefined ? next.contentJson : base?.contentJson,
  };
}

export function isEmptyPatch(patch: PendingPatch | null | undefined): boolean {
  return (
    !patch ||
    (patch.title === undefined && patch.contentJson === undefined)
  );
}

/**
 * Pure single-flight autosave controller (no React / DOM).
 * Concurrent queue while saving merges into `pending` and drains after success.
 */
export function createAutosaveController(options: {
  save: (pageId: string, patch: PendingPatch) => Promise<void>;
  onStatus?: (status: AutosaveStatus) => void;
  onSaved?: (patch: PendingPatch) => void;
  onErrorMessage?: (message: string) => void;
  /** Minimum ms between error toasts; default 3000. */
  toastMinIntervalMs?: number;
  now?: () => number;
}) {
  const toastMinIntervalMs = options.toastMinIntervalMs ?? 3000;
  const now = options.now ?? (() => Date.now());

  let pending: PendingPatch | null = null;
  let saving = false;
  let status: AutosaveStatus = "idle";
  let lastToastAt = Number.NEGATIVE_INFINITY;
  let enabled = true;

  const setStatus = (next: AutosaveStatus) => {
    status = next;
    options.onStatus?.(next);
  };

  const emitErrorToast = (message: string) => {
    const t = now();
    if (t - lastToastAt < toastMinIntervalMs) return;
    lastToastAt = t;
    options.onErrorMessage?.(message);
  };

  const persist = async (pageId: string, patch: PendingPatch): Promise<void> => {
    if (isEmptyPatch(patch) || !enabled) return;
    if (saving) {
      pending = mergePending(pending, patch);
      return;
    }

    saving = true;
    setStatus("saving");
    let succeeded = false;
    try {
      await options.save(pageId, patch);
      succeeded = true;
      setStatus("saved");
      options.onSaved?.(patch);
    } catch (err) {
      pending = mergePending(pending, patch);
      setStatus("error");
      const message =
        err instanceof Error && err.message
          ? err.message
          : "自动保存失败，可重试";
      emitErrorToast(message || "自动保存失败，可重试");
    } finally {
      saving = false;
      if (succeeded && !isEmptyPatch(pending) && enabled) {
        const more = pending!;
        pending = null;
        await persist(pageId, more);
      }
    }
  };

  return {
    getStatus: () => status,
    getPending: () => pending,
    isSaving: () => saving,
    setEnabled: (value: boolean) => {
      enabled = value;
      if (!value) {
        pending = null;
        setStatus("idle");
      }
    },
    queue: (pageId: string, patch: PendingPatch) => {
      if (!enabled) return;
      pending = mergePending(pending, patch);
      if (!saving) {
        setStatus("idle");
      }
      return pending;
    },
    takePending: (): PendingPatch | null => {
      const patch = pending;
      pending = null;
      return isEmptyPatch(patch) ? null : patch;
    },
    /** Take pending and persist (used after debounce / flush / retry / online). */
    flush: async (pageId: string) => {
      if (!enabled || isEmptyPatch(pending)) return;
      const patch = pending!;
      pending = null;
      await persist(pageId, patch);
    },
    /** Persist a concrete patch (e.g. page switch flush). */
    persistDirect: persist,
  };
}

export function autosaveStatusLabel(status: AutosaveStatus): string {
  switch (status) {
    case "saving":
      return "保存中…";
    case "saved":
      return "已保存";
    case "error":
      return "保存失败，可重试";
    default:
      return "";
  }
}
