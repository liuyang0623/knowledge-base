"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ApiError } from "@kb/api-client";
import type {
  PageDetail,
  PageSummary,
  SpaceMemberListItem,
  SpaceRole,
} from "@kb/shared";
import { api } from "@/lib/api";
import { firstPageId } from "@/lib/page-tree";
import { toast } from "@/components/ui/message-toast";

export type WorkspaceValue = {
  spaceId: string;
  spaceName: string;
  role: SpaceRole | null;
  canEdit: boolean;
  pages: PageSummary[];
  /** Space members for @ mention pickers (T-91). */
  members: SpaceMemberListItem[];
  activePageId: string | null;
  activePage: PageDetail | null;
  loading: boolean;
  creating: boolean;
  selectPage: (pageId: string) => void;
  /** Move a page under `parentId` (null = root) at `index` (omit = append). */
  movePage: (
    pageId: string,
    parentId: string | null,
    index?: number,
  ) => Promise<void>;
  moving: boolean;
  createRootPage: (title: string) => Promise<void>;
  /** Merge local fields after autosave without full reload. */
  applyLocalPagePatch: (patch: {
    title?: string;
    contentJson?: unknown;
  }) => void;
  /** Replace active page after restore; bumps editorEpoch so the editor remounts. */
  applyRestoredPage: (page: PageDetail) => void;
  /** Incremented on restore so PageBodyEditor can remount without reacting to autosave. */
  editorEpoch: number;
  reload: () => Promise<void>;
};

const WorkspaceContext = createContext<WorkspaceValue | null>(null);

/** Cross-remount in-flight dedupe (Strict Mode / Suspense remounts reset component refs). */
const pageDetailInflight = new Map<string, Promise<PageDetail>>();

export function useWorkspace(): WorkspaceValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used within WorkspaceProvider");
  }
  return ctx;
}

export function useOptionalWorkspace(): WorkspaceValue | null {
  return useContext(WorkspaceContext);
}

type WorkspaceProviderProps = {
  spaceId: string;
  children: ReactNode;
};

type SpaceData = {
  spaceName: string;
  pages: PageSummary[];
  members: SpaceMemberListItem[];
  role: SpaceRole | null;
};

export function WorkspaceProvider({ spaceId, children }: WorkspaceProviderProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pageFromUrl = searchParams.get("page");

  const [spaceName, setSpaceName] = useState("");
  const [role, setRole] = useState<SpaceRole | null>(null);
  const [pages, setPages] = useState<PageSummary[]>([]);
  const [members, setMembers] = useState<SpaceMemberListItem[]>([]);
  /** Space whose load has finished (success or error); `loading` is derived from it. */
  const [loadedSpaceId, setLoadedSpaceId] = useState<string | null>(null);
  /**
   * Optimistic selection until `?page=` catches up (`{ id: null }` = no page), so the
   * tree highlight and detail fetch react on click instead of after the navigation.
   */
  const [pendingSelection, setPendingSelection] = useState<{ id: string | null } | null>(
    null,
  );
  /** Last loaded detail; kept while the next selection loads (no empty flash). */
  const [loadedPage, setLoadedPage] = useState<PageDetail | null>(null);
  const [creating, setCreating] = useState(false);
  const [moving, setMoving] = useState(false);
  const [editorEpoch, setEditorEpoch] = useState(0);

  const loading = loadedSpaceId !== spaceId;
  const canEdit = role === "admin" || role === "editor";

  // Selection is derived from the URL and the page list (no effect that copies it into state).
  const urlActivePageId = useMemo(() => {
    if (loading) return pageFromUrl;
    if (pageFromUrl && pages.some((p) => p.id === pageFromUrl)) return pageFromUrl;
    return firstPageId(pages);
  }, [loading, pageFromUrl, pages]);

  // URL caught up with the optimistic selection → drop it (adjust state during render).
  if (pendingSelection && pendingSelection.id === pageFromUrl) {
    setPendingSelection(null);
  }

  const activePageId = pendingSelection ? pendingSelection.id : urlActivePageId;
  const activePage = activePageId ? loadedPage : null;

  // Latest list / URL helpers for callbacks and the detail effect, written after commit.
  const pagesRef = useRef(pages);
  const pageFromUrlRef = useRef(pageFromUrl);

  const syncUrl = useCallback(
    (nextPageId: string | null) => {
      const current = pageFromUrlRef.current;
      if (nextPageId === current || (!nextPageId && !current)) return;
      const params = new URLSearchParams(
        typeof window !== "undefined" ? window.location.search : "",
      );
      if (nextPageId) params.set("page", nextPageId);
      else params.delete("page");
      const q = params.toString();
      router.replace(q ? `/spaces/${spaceId}?${q}` : `/spaces/${spaceId}`, {
        scroll: false,
      });
    },
    [router, spaceId],
  );
  const syncUrlRef = useRef(syncUrl);

  useLayoutEffect(() => {
    pagesRef.current = pages;
    pageFromUrlRef.current = pageFromUrl;
    syncUrlRef.current = syncUrl;
  });

  /** Fetch only; callers apply the result (keeps setState out of effect bodies). */
  const fetchSpaceData = useCallback(async (): Promise<SpaceData> => {
    const [spaceRes, pagesRes, membersRes, meRes] = await Promise.all([
      api.getSpace(spaceId),
      api.listPages(spaceId),
      api.listSpaceMembers(spaceId),
      api.me(),
    ]);
    const mine = membersRes.members.find((m) => m.userId === meRes.user.id);
    return {
      spaceName: spaceRes.space.name,
      pages: pagesRes.pages,
      members: membersRes.members,
      role: mine?.role ?? null,
    };
  }, [spaceId]);

  const applySpaceData = useCallback((data: SpaceData) => {
    setSpaceName(data.spaceName);
    setPages(data.pages);
    setMembers(data.members);
    setRole(data.role);
  }, []);

  const handleLoadError = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) {
        router.replace(`/login?next=${encodeURIComponent(`/spaces/${spaceId}`)}`);
        return;
      }
      if (err instanceof ApiError && err.status === 404) {
        toast.error("空间不存在或你不是成员");
        router.replace("/spaces");
        return;
      }
      toast.error(err instanceof ApiError ? err.message : "加载失败");
    },
    [router, spaceId],
  );

  // Load (and reload when the space changes). State is only set once the request settles.
  useEffect(() => {
    let cancelled = false;
    fetchSpaceData()
      .then((data) => {
        if (!cancelled) applySpaceData(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) handleLoadError(err);
      })
      .finally(() => {
        if (!cancelled) setLoadedSpaceId(spaceId);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchSpaceData, applySpaceData, handleLoadError, spaceId]);

  /** Refresh in place (no loading state). */
  const reload = useCallback(async () => {
    try {
      applySpaceData(await fetchSpaceData());
    } catch (err) {
      handleLoadError(err);
    }
  }, [applySpaceData, fetchSpaceData, handleLoadError]);

  // Keep the URL in line with the resolved selection (side effects only: toast + navigate).
  useEffect(() => {
    if (loading || pendingSelection) return;
    if (pageFromUrl === urlActivePageId) return;
    if (pageFromUrl) toast.error("页面不存在或已删除");
    syncUrl(urlActivePageId);
  }, [loading, pendingSelection, pageFromUrl, urlActivePageId, syncUrl]);

  // Load detail only when the selected page id changes (not when list/URL helpers churn).
  useEffect(() => {
    if (loading || !activePageId) return;
    // Soft-deleted / unknown ids: selection effect redirects — never hit GET (avoids
    // 404 spam + uncaught ApiError when opening a page that still chips a dead link).
    if (!pagesRef.current.some((p) => p.id === activePageId)) {
      return;
    }

    const id = activePageId;
    let cancelled = false;

    let promise = pageDetailInflight.get(id);
    if (!promise) {
      promise = api.getPage(id).then((res) => res.page);
      pageDetailInflight.set(id, promise);
      // Attach catch so rejection is never "unhandled" if effect cleans up early.
      void promise.catch(() => undefined).finally(() => {
        if (pageDetailInflight.get(id) === promise) {
          pageDetailInflight.delete(id);
        }
      });
    }

    void (async () => {
      try {
        const page = await promise;
        if (!cancelled) setLoadedPage(page);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) {
          toast.error("页面不存在或已删除");
          // Drop the vanished page so the fallback cannot pick it again.
          const remaining = pagesRef.current.filter((p) => p.id !== id);
          setPages(remaining);
          const next = firstPageId(remaining);
          setPendingSelection({ id: next });
          syncUrlRef.current(next);
          return;
        }
        toast.error(err instanceof ApiError ? err.message : "加载页面失败");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activePageId, loading]);

  const selectPage = useCallback(
    (pageId: string) => {
      if (!pagesRef.current.some((p) => p.id === pageId)) {
        toast.error("页面不存在或已删除");
        return;
      }
      setPendingSelection({ id: pageId });
      syncUrl(pageId);
    },
    [syncUrl],
  );

  const createRootPage = useCallback(
    async (title: string) => {
      const trimmed = title.trim();
      if (!trimmed) return;
      setCreating(true);
      try {
        const res = await api.createPage(spaceId, { title: trimmed });
        applySpaceData(await fetchSpaceData());
        setPendingSelection({ id: res.page.id });
        setLoadedPage(res.page);
        syncUrl(res.page.id);
        toast.success("已创建页面");
      } catch (err) {
        if (err instanceof ApiError && err.status === 403) {
          toast.error("没有编辑权限（需要 editor 或 admin）");
        } else {
          toast.error(err instanceof ApiError ? err.message : "创建失败");
        }
        throw err;
      } finally {
        setCreating(false);
      }
    },
    [applySpaceData, fetchSpaceData, spaceId, syncUrl],
  );

  const movePage = useCallback(
    async (pageId: string, parentId: string | null, index?: number) => {
      setMoving(true);
      try {
        await api.movePage(pageId, { parentId, ...(index !== undefined ? { index } : {}) });
        applySpaceData(await fetchSpaceData());
      } catch (err) {
        if (err instanceof ApiError && err.status === 403) {
          toast.error("没有编辑权限（需要 editor 或 admin）");
        } else {
          toast.error(err instanceof ApiError ? err.message : "移动失败");
        }
        throw err;
      } finally {
        setMoving(false);
      }
    },
    [applySpaceData, fetchSpaceData],
  );

  const applyLocalPagePatch = useCallback(
    (patch: { title?: string; contentJson?: unknown }) => {
      setLoadedPage((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          ...(patch.title !== undefined ? { title: patch.title } : {}),
          ...(patch.contentJson !== undefined
            ? { contentJson: patch.contentJson }
            : {}),
          updatedAt: new Date().toISOString(),
        };
      });
      if (patch.title !== undefined) {
        setPages((list) =>
          list.map((p) =>
            p.id === activePageId ? { ...p, title: patch.title! } : p,
          ),
        );
      }
    },
    [activePageId],
  );

  const applyRestoredPage = useCallback((page: PageDetail) => {
    setLoadedPage(page);
    setPages((list) =>
      list.map((p) =>
        p.id === page.id
          ? {
              ...p,
              title: page.title,
              status: page.status,
              updatedAt: page.updatedAt,
              updatedById: page.updatedById,
            }
          : p,
      ),
    );
    setEditorEpoch((n) => n + 1);
  }, []);

  const value = useMemo<WorkspaceValue>(
    () => ({
      spaceId,
      spaceName,
      role,
      canEdit,
      pages,
      members,
      activePageId,
      activePage,
      loading,
      creating,
      selectPage,
      movePage,
      moving,
      createRootPage,
      applyLocalPagePatch,
      applyRestoredPage,
      editorEpoch,
      reload,
    }),
    [
      spaceId,
      spaceName,
      role,
      canEdit,
      pages,
      members,
      activePageId,
      activePage,
      loading,
      creating,
      selectPage,
      movePage,
      moving,
      createRootPage,
      applyLocalPagePatch,
      applyRestoredPage,
      editorEpoch,
      reload,
    ],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}
