"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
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

export function WorkspaceProvider({ spaceId, children }: WorkspaceProviderProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pageFromUrl = searchParams.get("page");

  const [spaceName, setSpaceName] = useState("");
  const [role, setRole] = useState<SpaceRole | null>(null);
  const [pages, setPages] = useState<PageSummary[]>([]);
  const [members, setMembers] = useState<SpaceMemberListItem[]>([]);
  const [activePageId, setActivePageId] = useState<string | null>(pageFromUrl);
  const [activePage, setActivePage] = useState<PageDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [moving, setMoving] = useState(false);
  const [editorEpoch, setEditorEpoch] = useState(0);

  const canEdit = role === "admin" || role === "editor";

  // Keep latest list / URL helpers in refs so detail fetch does not re-run on them.
  const pagesRef = useRef(pages);
  pagesRef.current = pages;
  const pageFromUrlRef = useRef(pageFromUrl);
  pageFromUrlRef.current = pageFromUrl;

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
  syncUrlRef.current = syncUrl;

  const loadList = useCallback(async () => {
    const [spaceRes, pagesRes, membersRes, meRes] = await Promise.all([
      api.getSpace(spaceId),
      api.listPages(spaceId),
      api.listSpaceMembers(spaceId),
      api.me(),
    ]);
    setSpaceName(spaceRes.space.name);
    setPages(pagesRes.pages);
    setMembers(membersRes.members);
    const mine = membersRes.members.find((m) => m.userId === meRes.user.id);
    setRole(mine?.role ?? null);
    return pagesRes.pages;
  }, [spaceId]);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      await loadList();
    } catch (err) {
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
    } finally {
      setLoading(false);
    }
  }, [loadList, router, spaceId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  // Resolve selection when list / URL changes
  useEffect(() => {
    if (loading) return;
    const preferred = pageFromUrl;
    const fallback = firstPageId(pages);
    const next =
      preferred && pages.some((p) => p.id === preferred)
        ? preferred
        : fallback;

    setActivePageId((prev) => (prev === next ? prev : next));

    if (preferred && preferred !== next) {
      toast.error("页面不存在或已删除");
      syncUrl(next);
      return;
    }
    if (!preferred && next) {
      syncUrl(next);
    }
  }, [loading, pageFromUrl, pages, syncUrl]);

  // Load detail only when the selected page id changes (not when list/URL helpers churn).
  useEffect(() => {
    if (loading) return;
    if (!activePageId) {
      setActivePage(null);
      return;
    }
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
        if (!cancelled) setActivePage(page);
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 404) {
          toast.error("页面不存在或已删除");
          const next = firstPageId(
            pagesRef.current.filter((p) => p.id !== id),
          );
          setActivePageId(next);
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
      setActivePageId(pageId);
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
        const list = await loadList();
        setPages(list);
        setActivePageId(res.page.id);
        setActivePage(res.page);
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
    [loadList, spaceId, syncUrl],
  );

  const movePage = useCallback(
    async (pageId: string, parentId: string | null, index?: number) => {
      setMoving(true);
      try {
        await api.movePage(pageId, { parentId, ...(index !== undefined ? { index } : {}) });
        setPages(await loadList());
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
    [loadList],
  );
  const applyLocalPagePatch = useCallback(
    (patch: { title?: string; contentJson?: unknown }) => {
      setActivePage((prev) => {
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
    setActivePage(page);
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
