"use client";

import { PageBodyEditor } from "@/components/layout/page-body-editor";
import { useOptionalWorkspace } from "@/components/layout/workspace-context";
import { cn } from "@/lib/utils";

type EditorPaneProps = {
  reading?: boolean;
};

export function EditorPane({ reading = false }: EditorPaneProps) {
  const workspace = useOptionalWorkspace();

  if (!workspace) {
    return (
      <main className="min-w-0 flex-1 overflow-y-auto bg-card">
        <p className="px-10 py-12 text-sm text-muted-foreground">
          请从空间列表打开工作区。
        </p>
      </main>
    );
  }

  const page = workspace.activePage;
  if (workspace.loading && !page) {
    return (
      <main className="min-w-0 flex-1 overflow-y-auto bg-card">
        <p className="px-10 py-12 text-sm text-muted-foreground">加载中…</p>
      </main>
    );
  }
  if (!page) {
    return (
      <main className="min-w-0 flex-1 overflow-y-auto bg-card">
        <p className="px-10 py-12 text-sm text-muted-foreground">
          {workspace.canEdit
            ? "选择左侧页面，或新建一个根页面。"
            : "此空间暂无页面。"}
        </p>
      </main>
    );
  }

  const statusLabel = page.status === "published" ? "已发布" : "草稿";
  return (
    <main className="min-w-0 flex-1 overflow-y-auto bg-card">
      <PageBodyEditor
        key={`${page.id}:${workspace.editorEpoch}`}
        pageId={page.id}
        spaceId={workspace.spaceId}
        title={page.title}
        contentJson={page.contentJson}
        editable={workspace.canEdit}
        meta={`${statusLabel} · 更新于 ${formatTime(page.updatedAt)}`}
        onSaved={workspace.applyLocalPagePatch}
        className={cn(
          "transition-[max-width] duration-200",
          reading ? "max-w-[820px]" : "max-w-[700px]",
        )}
      />
    </main>
  );
}

function formatTime(iso: string) {
  try {
    return new Date(iso).toLocaleString("zh-CN", {
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}
