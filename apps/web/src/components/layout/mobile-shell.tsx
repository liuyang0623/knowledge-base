"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { PageSummary } from "@kb/shared";
import {
  ChevronLeft,
  FileText,
  GitBranch,
  History,
  MessageSquare,
  Moon,
  MoreHorizontal,
  Plus,
  Search,
  Sun,
} from "lucide-react";

import { BacklinksPanel } from "@/components/layout/backlinks-panel";
import { CommentsPanel } from "@/components/layout/comments-panel";
import { CreatePageDialog } from "@/components/layout/create-page-dialog";
import { MovePageDialog } from "@/components/layout/move-page-dialog";
import { NotificationsMenu } from "@/components/layout/notifications-menu";
import { PageBodyEditor } from "@/components/layout/page-body-editor";
import { UserMenu } from "@/components/layout/user-menu";
import { VersionsPanel } from "@/components/layout/versions-panel";
import { useOptionalWorkspace } from "@/components/layout/workspace-context";
import { useTheme } from "@/components/theme-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { HighlightText } from "@/components/ui/highlight-text";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSpaceSearch } from "@/hooks/use-space-search";
import { buildPageTreeRows } from "@/lib/page-tree";
import { spaceRoleLabel } from "@/lib/space-role-label";
import { cn } from "@/lib/utils";

type MobileView = "list" | "detail";
type SheetPanel = "comments" | "backlinks" | "versions" | null;

export function MobileShell() {
  const workspace = useOptionalWorkspace();
  const { theme, toggleTheme } = useTheme();
  const [view, setView] = useState<MobileView>("list");
  const [sheet, setSheet] = useState<SheetPanel>(null);
  const [query, setQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [movingPage, setMovingPage] = useState<PageSummary | null>(null);
  const prevActivePageIdRef = useRef<string | null>(null);

  const live = Boolean(workspace);
  const trimmedQuery = query.trim();
  const searching = live && trimmedQuery.length > 0;
  const { results: searchResults, loading: searchLoading } = useSpaceSearch(
    searching ? (workspace?.spaceId ?? null) : null,
    query,
  );

  const treeRows = useMemo(() => {
    if (!workspace) return [];
    return buildPageTreeRows(workspace.pages);
  }, [workspace]);

  // Deep link / external selection: promote to detail when activePageId appears or changes.
  // User "back to list" keeps activePageId — do not force detail while id is unchanged.
  useEffect(() => {
    const id = workspace?.activePageId ?? null;
    const prev = prevActivePageIdRef.current;
    prevActivePageIdRef.current = id;

    if (!id) {
      setView("list");
      return;
    }
    if (prev !== id) {
      setView("detail");
    }
  }, [workspace?.activePageId]);

  const openLivePage = (id: string) => {
    workspace?.selectPage(id);
    setView("detail");
  };

  const detailTitle = workspace?.activePage?.title ?? "页面";

  if (!workspace) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-background px-6 text-center">
        <p className="text-sm text-muted-foreground">请从空间列表打开工作区。</p>
        <Link
          href="/spaces"
          className="text-sm font-medium text-primary hover:underline"
        >
          前往空间
        </Link>
      </div>
    );
  }

  return (
    // Edge-to-edge fill; safe-area padding lives on chrome bars so glass/bg
    // extends under the status bar (no blank strip).
    <div className="flex h-dvh flex-col overflow-hidden bg-background pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      {view === "list" ? (
        <>
          <header className="kb-glass-bar shrink-0 border-b border-border/80 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-3">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="text-[13px] text-muted-foreground">
                  <Link href="/" className="hover:text-foreground">
                    首页
                  </Link>
                  <span className="mx-1">/</span>
                  <Link href="/spaces" className="hover:text-foreground">
                    空间
                  </Link>
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-[22px] font-semibold tracking-tight">
                    {workspace.spaceName || "…"}
                  </h1>
                  {spaceRoleLabel(workspace.role) ? (
                    <Badge variant="secondary" className="text-[11px]">
                      {spaceRoleLabel(workspace.role)}
                    </Badge>
                  ) : null}
                </div>
              </div>
              <div className="flex items-center gap-0.5">
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="rounded-lg"
                  aria-label={theme === "dark" ? "浅色模式" : "深色模式"}
                  onClick={toggleTheme}
                >
                  {theme === "dark" ? (
                    <Sun className="size-4" />
                  ) : (
                    <Moon className="size-4" />
                  )}
                </Button>
                <NotificationsMenu />
                <UserMenu className="ml-1" />
              </div>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="h-9 rounded-full border-0 bg-muted/90 pl-8 shadow-none"
                placeholder="搜索本空间"
              />
            </div>
          </header>

          <ScrollArea className="min-h-0 flex-1">
            {searching ? (
              searchLoading ? (
                <p className="px-4 py-6 text-sm text-muted-foreground">
                  搜索中…
                </p>
              ) : searchResults.length === 0 ? (
                <p className="px-4 py-6 text-sm text-muted-foreground">
                  无匹配页面
                </p>
              ) : (
                <ul className="px-2 py-2">
                  {searchResults.map((hit) => (
                    <li key={hit.id}>
                      <button
                        type="button"
                        onClick={() => openLivePage(hit.id)}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left active:bg-muted"
                      >
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                          <FileText className="size-4 text-muted-foreground" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[16px] font-medium tracking-tight">
                            <HighlightText text={hit.title} query={trimmedQuery} />
                          </div>
                          {hit.snippet ? (
                            <div className="line-clamp-2 text-[13px] leading-snug text-muted-foreground">
                              <HighlightText
                                text={hit.snippet}
                                query={trimmedQuery}
                              />
                            </div>
                          ) : null}
                          <div className="truncate text-[12px] text-muted-foreground/80">
                            {new Date(hit.updatedAt).toLocaleString()}
                          </div>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )
            ) : treeRows.length === 0 ? (
              <p className="px-4 py-6 text-sm text-muted-foreground">
                暂无页面
              </p>
            ) : (
              <ul className="px-2 py-2">
                {treeRows.map(({ page, depth }) => (
                  <li key={page.id} className="relative">
                    <button
                      type="button"
                      onClick={() => openLivePage(page.id)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left active:bg-muted",
                        workspace.canEdit && "pr-12",
                      )}
                      style={{ paddingLeft: 12 + depth * 14 }}
                    >
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                        <FileText className="size-4 text-muted-foreground" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[16px] font-medium tracking-tight">
                          {page.title}
                        </div>
                        <div className="truncate text-[13px] text-muted-foreground">
                          {page.status === "published" ? "已发布" : "草稿"}
                        </div>
                      </div>
                    </button>
                    {workspace.canEdit ? (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`移动「${page.title}」`}
                        className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg"
                        onClick={() => setMovingPage(page)}
                      >
                        <MoreHorizontal className="size-4" />
                      </Button>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </ScrollArea>

          {workspace.canEdit ? (
            <div className="kb-glass-bar shrink-0 border-t border-border/80 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
              <Button
                className="h-11 w-full rounded-xl text-[15px] font-semibold"
                onClick={() => setCreateOpen(true)}
              >
                <Plus className="size-4" />
                新建页面
              </Button>
            </div>
          ) : null}
        </>
      ) : (
        <>
          <header className="kb-glass-bar flex min-h-12 shrink-0 items-center gap-1 border-b border-border/80 px-2 pt-[env(safe-area-inset-top)]">
            <Button
              variant="ghost"
              size="sm"
              className="h-9 gap-0.5 rounded-lg px-2 text-primary"
              onClick={() => setView("list")}
            >
              <ChevronLeft className="size-5" />
              页面
            </Button>
            <div className="min-w-0 flex-1 truncate text-center text-[15px] font-semibold">
              {detailTitle}
            </div>
            <NotificationsMenu />
            <UserMenu className="ml-0.5" />
            <Button
              variant="ghost"
              size="icon-sm"
              className="rounded-lg"
              aria-label="更多"
              onClick={() => setSheet("comments")}
            >
              <MoreHorizontal className="size-5" />
            </Button>
          </header>

          <ScrollArea className="min-h-0 flex-1 bg-card">
            {workspace.activePage ? (
              <PageBodyEditor
                key={`${workspace.activePage.id}:${workspace.editorEpoch}`}
                compact
                lightEdit
                pageId={workspace.activePage.id}
                spaceId={workspace.spaceId}
                title={workspace.activePage.title}
                contentJson={workspace.activePage.contentJson}
                editable={workspace.canEdit}
                meta={
                  workspace.activePage.status === "published"
                    ? "已发布"
                    : "草稿"
                }
                onSaved={workspace.applyLocalPagePatch}
              />
            ) : (
              <p className="px-4 py-6 text-sm text-muted-foreground">
                未选择页面
              </p>
            )}
          </ScrollArea>

          <nav className="kb-glass-bar flex shrink-0 items-center justify-around border-t border-border/80 px-2 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
            <Button
              variant="ghost"
              className="h-11 flex-1 flex-col gap-0.5 rounded-xl text-[11px] text-muted-foreground"
              onClick={() => setSheet("comments")}
            >
              <MessageSquare className="size-5 text-foreground" />
              评论
            </Button>
            <Button
              variant="ghost"
              className="h-11 flex-1 flex-col gap-0.5 rounded-xl text-[11px] text-muted-foreground"
              onClick={() => setSheet("backlinks")}
            >
              <GitBranch className="size-5 text-foreground" />
              链接
            </Button>
            <Button
              variant="ghost"
              className="h-11 flex-1 flex-col gap-0.5 rounded-xl text-[11px] text-muted-foreground"
              onClick={() => setSheet("versions")}
            >
              <History className="size-5 text-foreground" />
              版本
            </Button>
          </nav>
        </>
      )}

      <Sheet
        open={sheet !== null}
        onOpenChange={(open) => {
          if (!open) setSheet(null);
        }}
      >
        <SheetContent
          side="bottom"
          className="max-h-[78dvh] rounded-t-2xl border-border/80 bg-card p-0"
        >
          <SheetHeader className="border-b border-border/80 px-4 py-3 text-left">
            <SheetTitle className="text-[17px]">页面工具</SheetTitle>
          </SheetHeader>
          <Tabs
            value={sheet ?? "comments"}
            onValueChange={(v) => setSheet(v as SheetPanel)}
            className="flex min-h-0 flex-1 flex-col gap-0"
          >
            <div className="px-4 pt-3">
              <TabsList className="kb-segmented grid h-9 w-full grid-cols-3">
                <TabsTrigger value="comments" className="gap-1">
                  <MessageSquare className="size-3.5" />
                  评论
                </TabsTrigger>
                <TabsTrigger value="backlinks" className="gap-1">
                  <GitBranch className="size-3.5" />
                  链接
                </TabsTrigger>
                <TabsTrigger value="versions" className="gap-1">
                  <History className="size-3.5" />
                  版本
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent
              value="comments"
              className="mt-0 flex min-h-0 flex-1 flex-col overflow-hidden px-4 py-3"
            >
              <CommentsPanel
                active={sheet === "comments"}
                className="min-h-0 flex-1"
              />
            </TabsContent>

            <TabsContent
              value="backlinks"
              className="mt-0 overflow-y-auto px-4 py-3"
            >
              <BacklinksPanel active={sheet === "backlinks"} />
            </TabsContent>

            <TabsContent
              value="versions"
              className="mt-0 overflow-y-auto px-4 py-3"
            >
              <VersionsPanel active={sheet === "versions"} />
            </TabsContent>
          </Tabs>
        </SheetContent>
      </Sheet>

      {workspace.canEdit ? (
        <MovePageDialog
          page={movingPage}
          onOpenChange={(open) => {
            if (!open) setMovingPage(null);
          }}
        />
      ) : null}

      {workspace.canEdit ? (
        <CreatePageDialog
          open={createOpen}
          pending={workspace.creating}
          onOpenChange={setCreateOpen}
          onSubmit={async (title) => {
            await workspace.createRootPage(title);
            setView("detail");
          }}
        />
      ) : null}
    </div>
  );
}
