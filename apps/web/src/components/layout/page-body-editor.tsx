"use client";

import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  BROKEN_PAGE_LINK_LABEL,
  DocumentEditor,
  contentEqualsIgnoringSignedSrc,
  triggerPageLinkSuggest,
  uploadAndInsertImage,
  type Editor,
  type JSONContent,
} from "@kb/editor";
import { ApiError } from "@kb/api-client";

import {
  autosaveStatusLabel,
  usePageAutosave,
} from "@/hooks/use-page-autosave";
import { EditorFormattingToolbar } from "@/components/layout/editor-formatting-toolbar";
import { useOptionalWorkspace } from "@/components/layout/workspace-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/message-toast";
import { api } from "@/lib/api";
import { uploadSpaceImage } from "@/lib/upload-space-image";
import { cn } from "@/lib/utils";

type PageBodyEditorProps = {
  pageId: string;
  spaceId: string;
  title: string;
  contentJson: unknown;
  editable: boolean;
  meta?: string;
  compact?: boolean;
  /** Mobile light-edit: desktop guidance + secondary insert actions (T-121). */
  lightEdit?: boolean;
  className?: string;
  onSaved?: (patch: { title?: string; contentJson?: unknown }) => void;
};

function asJsonContent(value: unknown): JSONContent {
  if (value && typeof value === "object" && (value as { type?: string }).type === "doc") {
    return value as JSONContent;
  }
  return { type: "doc", content: [{ type: "paragraph" }] };
}

export function PageBodyEditor({
  pageId,
  spaceId,
  title,
  contentJson,
  editable,
  meta,
  compact = false,
  lightEdit = false,
  className,
  onSaved,
}: PageBodyEditorProps) {
  const workspace = useOptionalWorkspace();
  const [draftTitle, setDraftTitle] = useState(title);
  const [uploading, setUploading] = useState(false);
  const [editor, setEditor] = useState<Editor | null>(null);
  const editorRef = useRef<Editor | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  /** Last known saved/loaded doc — ignore editor noise that only refreshes signed URLs. */
  const baselineContentRef = useRef<JSONContent>(asJsonContent(contentJson));
  const { status, queueTitle, queueContent, flush, retry } = usePageAutosave({
    pageId,
    enabled: editable,
    onSaved: (patch) => {
      if (patch.contentJson) {
        baselineContentRef.current = patch.contentJson;
      }
      onSaved?.(patch);
    },
  });

  const pageLinkCandidates = useMemo(
    () =>
      (workspace?.pages ?? [])
        .filter((p) => p.id !== pageId)
        .map((p) => ({ id: p.id, title: p.title })),
    [workspace?.pages, pageId],
  );

  const mentionCandidates = useMemo(
    () =>
      (workspace?.members ?? []).map((m) => ({
        id: m.userId,
        label: m.user.displayName,
        avatarUrl: m.user.avatarUrl,
      })),
    [workspace?.members],
  );

  const onOpenPage = useCallback(
    (targetId: string) => {
      // selectPage validates against the live page list (toast if missing/deleted).
      workspace?.selectPage(targetId);
    },
    [workspace],
  );

  // All live pages incl. the current one — self-links must not render as broken (T-53).
  const livePageIds = useMemo(
    () => new Set((workspace?.pages ?? []).map((p) => p.id)),
    [workspace?.pages],
  );

  const onBrokenLink = useCallback(() => {
    toast.error(`${BROKEN_PAGE_LINK_LABEL}，链接已失效`);
  }, []);

  const insertPageLinkTrigger = () => {
    const ed = editorRef.current;
    if (!ed || !editable) return;
    triggerPageLinkSuggest(ed);
  };

  // Re-sync the title input when the page or its saved title changes
  // (adjust state during render instead of an effect; same behavior as before).
  const [titleSource, setTitleSource] = useState({ pageId, title });
  if (titleSource.pageId !== pageId || titleSource.title !== title) {
    setTitleSource({ pageId, title });
    setDraftTitle(title);
  }

  // Reset baseline when switching pages (same render supplies that page's contentJson).
  useEffect(() => {
    baselineContentRef.current = asJsonContent(contentJson);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on page switch
  }, [pageId]);

  const onUploadImage = useCallback(
    async (file: File) => {
      setUploading(true);
      try {
        return await uploadSpaceImage(spaceId, file);
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : "图片上传失败";
        toast.error(message);
        throw err;
      } finally {
        setUploading(false);
      }
    },
    [spaceId],
  );

  const resolveImageSrc = useCallback(async (fileId: string) => {
    try {
      const res = await api.getFileUrl(fileId);
      return res.url;
    } catch {
      return null;
    }
  }, []);

  const onEditorReady = useCallback((ed: Editor | null) => {
    editorRef.current = ed;
    setEditor(ed);
  }, []);

  const onPickFiles = async (list: FileList | null) => {
    const editor = editorRef.current;
    if (!editor || !list?.length) return;
    for (const file of Array.from(list)) {
      try {
        await uploadAndInsertImage(editor, file, onUploadImage);
      } catch {
        // toast already shown
      }
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const statusText = autosaveStatusLabel(status);

  return (
    <div className="kb-page-body relative w-full">
      {editable ? (
        <EditorFormattingToolbar
          editor={editor}
          editable={editable}
          compact={lightEdit}
          uploading={uploading}
          onInsertPageLink={insertPageLinkTrigger}
          onInsertImage={() => fileInputRef.current?.click()}
          className={cn(
            compact ? "px-3" : "px-4 sm:px-6",
          )}
        />
      ) : null}

      {editable ? (
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/gif,image/webp"
          className="hidden"
          onChange={(e) => void onPickFiles(e.target.files)}
        />
      ) : null}

      <article
        className={cn(
          "mx-auto w-full",
          compact ? "max-w-none px-4 py-6" : "max-w-[700px] px-10 py-10",
          className,
        )}
      >
        {!editable && workspace && !workspace.canEdit ? (
          <div
            role="status"
            className="mb-4 rounded-lg border border-border/70 bg-muted/50 px-3 py-2 text-[13px] text-muted-foreground"
          >
            你是该空间的查看者，只能阅读，无法编辑。
          </div>
        ) : null}

        {editable && lightEdit ? (
          <div
            role="note"
            className="mb-4 rounded-lg border border-border/70 bg-muted/40 px-3 py-2 text-[13px] text-muted-foreground"
          >
            手机上可轻量改标题与正文；完整编辑建议在桌面完成。
          </div>
        ) : null}

        <div className="mb-3 flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
          {meta ? <span>{meta}</span> : null}
          {!editable ? (
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium">
              只读
            </span>
          ) : null}
          {editable && statusText ? (
            <span
              className={cn(
                status === "error" && "text-destructive",
                status === "saved" && "text-muted-foreground",
              )}
            >
              · {statusText}
            </span>
          ) : null}
          {editable && status === "error" ? (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-9 min-h-9 px-2.5 text-[12px]"
              onClick={() => retry()}
            >
              重试
            </Button>
          ) : null}
        </div>

        {editable ? (
          <Input
            value={draftTitle}
            onChange={(e) => {
              const next = e.target.value;
              setDraftTitle(next);
              if (next.trim()) queueTitle(next.trim());
            }}
            onBlur={() => {
              if (!draftTitle.trim()) {
                setDraftTitle(title);
                return;
              }
              void flush();
            }}
            className={cn(
              "mb-6 h-auto border-0 bg-transparent px-0 font-semibold tracking-tight shadow-none focus-visible:ring-0",
              compact ? "text-[28px] leading-tight" : "mb-8 text-[32px] leading-tight",
            )}
            aria-label="页面标题"
          />
        ) : (
          <h1
            className={cn(
              "mb-6 font-semibold tracking-tight text-foreground",
              compact ? "text-[28px] leading-tight" : "mb-8 text-[32px] leading-tight",
            )}
          >
            {title}
          </h1>
        )}

        <DocumentEditor
          key={pageId}
          docId={pageId}
          content={asJsonContent(contentJson)}
          editable={editable}
          className="kb-prose"
          enableSlashCommands={editable}
          onChange={(json) => {
            // Ignore signed-URL refresh / TipTap normalize that matches loaded doc.
            if (contentEqualsIgnoringSignedSrc(json, baselineContentRef.current)) {
              return;
            }
            // Keep typing responsive on large docs; autosave queue is non-urgent.
            startTransition(() => {
              queueContent(json);
            });
          }}
          onUploadImage={editable ? onUploadImage : undefined}
          onSlashInsertImage={
            editable ? () => fileInputRef.current?.click() : undefined
          }
          resolveImageSrc={resolveImageSrc}
          onEditorReady={onEditorReady}
          pageLinkCandidates={pageLinkCandidates}
          onOpenPage={onOpenPage}
          livePageIds={workspace ? livePageIds : undefined}
          onBrokenLink={onBrokenLink}
          mentionCandidates={mentionCandidates}
        />
      </article>
    </div>
  );
}
