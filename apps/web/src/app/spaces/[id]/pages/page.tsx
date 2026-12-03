"use client";

import Link from "next/link";
import {
  FormEvent,
  Suspense,
  useCallback,
  useMemo,
  useState,
} from "react";
import { useParams, useRouter } from "next/navigation";
import { ApiError } from "@kb/api-client";
import type { PageStatus, PageSummary, SpaceRole } from "@kb/shared";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { toast } from "@/components/ui/message-toast";
import { useKeyedResource } from "@/hooks/use-keyed-resource";
import { buildPageTreeRows } from "@/lib/page-tree";
import { spaceRoleLabel } from "@/lib/space-role-label";

function TreeGuides({
  depth,
  isLast,
  ancestorContinues,
}: {
  depth: number;
  isLast: boolean;
  ancestorContinues: boolean[];
}) {
  if (depth === 0) return null;
  return (
    <span className="mr-1 flex shrink-0 self-stretch" aria-hidden>
      {Array.from({ length: depth }, (_, i) => {
        const isLeafCol = i === depth - 1;
        const continues = ancestorContinues[i] ?? false;
        if (isLeafCol) {
          return (
            <span key={i} className="relative w-4 self-stretch">
              <span
                className={`absolute left-1/2 top-0 w-px -translate-x-1/2 bg-border/80 ${
                  isLast ? "h-[calc(50%+1px)]" : "h-full"
                }`}
              />
              <span className="absolute left-1/2 top-1/2 h-px w-2.5 -translate-y-1/2 bg-border/80" />
            </span>
          );
        }
        return (
          <span key={i} className="relative w-4 self-stretch">
            {continues ? (
              <span className="absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-border/80" />
            ) : null}
          </span>
        );
      })}
    </span>
  );
}

function apiErrorCode(err: unknown): string | undefined {
  if (!(err instanceof ApiError) || !err.body || typeof err.body !== "object") {
    return undefined;
  }
  const code = (err.body as { error?: { code?: string } }).error?.code;
  return typeof code === "string" ? code : undefined;
}

function pageActionError(err: unknown, fallback: string): string {
  const code = apiErrorCode(err);
  if (code === "HAS_CHILDREN") return "请先删除子页面后再删除此页";
  if (code === "INVALID_PARENT") return "父页面无效或不存在";
  if (code === "FORBIDDEN") return "没有编辑权限（需要 editor 或 admin）";
  if (err instanceof ApiError) return err.message || fallback;
  return fallback;
}

function canEdit(role: SpaceRole | null): boolean {
  return role === "admin" || role === "editor";
}

export default function SpacePagesPage() {
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex min-h-dvh max-w-3xl items-center justify-center px-4 text-sm text-muted-foreground">
          加载中…
        </main>
      }
    >
      <SpacePagesInner />
    </Suspense>
  );
}

type PagesData = {
  spaceName: string;
  pages: PageSummary[];
  myRole: SpaceRole | null;
};

function SpacePagesInner() {
  const params = useParams<{ id: string }>();
  const spaceId = params.id;
  const router = useRouter();

  const fetchPageData = useCallback(async (): Promise<PagesData> => {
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
      myRole: mine?.role ?? null,
    };
  }, [spaceId]);

  const handleLoadError = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 401) {
        router.replace(`/login?next=/spaces/${spaceId}/pages`);
        return;
      }
      toast.error(err instanceof ApiError ? err.message : "加载失败");
    },
    [router, spaceId],
  );

  const { data, loading, mutate } = useKeyedResource<PagesData>(spaceId, fetchPageData, {
    onError: handleLoadError,
  });
  const pages = useMemo(() => data?.pages ?? [], [data]);
  const spaceName = data?.spaceName ?? "";
  const myRole = data?.myRole ?? null;
  const [title, setTitle] = useState("");
  const [parentId, setParentId] = useState("");
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PageSummary | null>(null);
  const [deleting, setDeleting] = useState(false);
  /** Inbound link count for the page pending delete (T-53); null = unknown / lookup failed. */
  const [deleteBacklinks, setDeleteBacklinks] = useState<{
    pageId: string;
    count: number;
  } | null>(null);

  const editable = canEdit(myRole);
  const treeRows = useMemo(() => buildPageTreeRows(pages), [pages]);

  /** Refresh after a write; updates in place (no loading flash). */
  async function load() {
    try {
      mutate(await fetchPageData());
    } catch (err) {
      handleLoadError(err);
    }
  }

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    if (!editable) return;
    setCreating(true);
    try {
      await api.createPage(spaceId, {
        title: title.trim(),
        parentId: parentId || null,
      });
      setTitle("");
      setParentId("");
      await load();
    } catch (err) {
      toast.error(pageActionError(err, "创建失败"));
    } finally {
      setCreating(false);
    }
  }

  async function toggleStatus(page: PageSummary) {
    if (!editable) return;
    const next: PageStatus =
      page.status === "published" ? "draft" : "published";
    setBusyId(page.id);
    try {
      await api.updatePage(page.id, { status: next });
      await load();
    } catch (err) {
      toast.error(pageActionError(err, "更新失败"));
    } finally {
      setBusyId(null);
    }
  }

  async function openDelete(page: PageSummary) {
    setDeleteTarget(page);
    setDeleteBacklinks(null);
    try {
      const res = await api.listBacklinks(page.id);
      setDeleteBacklinks({ pageId: page.id, count: res.backlinks.length });
    } catch {
      // Fall back to the default copy; lookup failure must not block delete.
    }
  }

  const deleteDescription = (() => {
    const base = `确认软删「${deleteTarget?.title ?? ""}」？有子页面时无法删除。`;
    const count =
      deleteTarget && deleteBacklinks?.pageId === deleteTarget.id
        ? deleteBacklinks.count
        : 0;
    return count > 0
      ? `${base}${count} 个页面链接到此页，删除后这些链接将显示为断链。`
      : base;
  })();

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setBusyId(deleteTarget.id);
    try {
      await api.deletePage(deleteTarget.id);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      setDeleteTarget(null);
      toast.error(pageActionError(err, "删除失败"));
    } finally {
      setDeleting(false);
      setBusyId(null);
    }
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col gap-8 px-6 py-10">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">
            <Link href="/spaces" className="hover:text-foreground">
              空间
            </Link>
            {" / "}
            页面
            {" · "}
            <Link
              href={`/spaces/${spaceId}/members`}
              className="hover:text-foreground"
            >
              成员
            </Link>
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">
            {spaceName || "页面"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            按父子层级展示；软删有子页时会拒绝
          </p>
        </div>
      </div>

      {editable ? (
        <form
          onSubmit={onCreate}
          className="flex flex-col gap-3 rounded-xl border border-border/80 p-4"
        >
          <h2 className="text-sm font-medium">新建页面</h2>
          <Input
            required
            placeholder="标题"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <select
            className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
            value={parentId}
            onChange={(e) => setParentId(e.target.value)}
          >
            <option value="">无父级（根页面）</option>
            {treeRows.map(({ page, depth }) => (
              <option key={page.id} value={page.id}>
                {" ".repeat(depth)}
                {depth > 0 ? "└ " : ""}
                {page.title}
              </option>
            ))}
          </select>
          <Button type="submit" disabled={creating}>
            {creating ? "创建中…" : "创建"}
          </Button>
        </form>
      ) : (
        <p className="rounded-lg border border-border/70 bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
          你是该空间的{spaceRoleLabel(myRole) ?? "查看者"}，只能浏览页面，无法新建或修改。
        </p>
      )}

      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium text-muted-foreground">页面树</h2>
        {loading ? (
          <p className="text-sm text-muted-foreground">加载中…</p>
        ) : pages.length === 0 ? (
          <p className="text-sm text-muted-foreground">暂无页面。</p>
        ) : (
          <ul className="rounded-xl border border-border/80 py-1">
            {treeRows.map(({ page, depth, isLast, ancestorContinues, childCount }) => {
              const busy = busyId === page.id;
              return (
                <li
                  key={page.id}
                  className="flex items-stretch gap-2 px-3 hover:bg-muted/40"
                >
                  <div className="flex min-w-0 flex-1 items-stretch gap-0.5 py-2.5">
                    <TreeGuides
                      depth={depth}
                      isLast={isLast}
                      ancestorContinues={ancestorContinues}
                    />
                    <div className="flex min-w-0 flex-1 flex-col justify-center">
                      <div className="flex items-center gap-2 truncate">
                        <span
                          className={`truncate text-[15px] ${
                            depth === 0 ? "font-semibold" : "font-medium"
                          }`}
                        >
                          {page.title}
                        </span>
                        {childCount > 0 ? (
                          <span className="shrink-0 rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                            {childCount} 子页
                          </span>
                        ) : null}
                      </div>
                      <div className="truncate text-xs text-muted-foreground">
                        {page.status === "published" ? "已发布" : "草稿"}
                        {depth > 0 ? ` · 第 ${depth + 1} 层` : " · 根页面"}
                      </div>
                    </div>
                  </div>
                  {editable ? (
                    <div className="flex shrink-0 items-center gap-1 py-2.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => void toggleStatus(page)}
                      >
                        {page.status === "published" ? "设为草稿" : "发布"}
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        onClick={() => void openDelete(page)}
                      >
                        删除
                      </Button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="删除页面？"
        description={deleteDescription}
        confirmLabel="删除"
        destructive
        pending={deleting}
        onConfirm={() => void confirmDelete()}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      />
    </main>
  );
}
