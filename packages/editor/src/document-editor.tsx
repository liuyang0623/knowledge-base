"use client";

import { useEditor, EditorContent, type Editor, type JSONContent } from "@tiptap/react";
import { useEffect, useRef } from "react";
import { createEditorExtensions } from "./extensions";
import {
  refreshPageLinkViews,
  setPageLinkHost,
  type PageLinkCandidate,
  type PageLinkStorage,
} from "./page-link";
import {
  type UserMentionCandidate,
  type UserMentionStorage,
} from "./user-mention";
import type { SlashCommandStorage } from "./slash-commands";

export type { JSONContent, Editor };
export type { PageLinkCandidate } from "./page-link";
export type { UserMentionCandidate } from "./user-mention";

export type UploadImageResult = {
  src: string;
  fileId: string;
  alt?: string;
};

export type DocumentEditorProps = {
  /** Remount when this changes (preferred for page switches). */
  docId?: string;
  content?: JSONContent | null;
  editable?: boolean;
  placeholder?: string;
  className?: string;
  onChange?: (json: JSONContent) => void;
  /** Upload local image files (paste/drop/toolbar). Omit when read-only. */
  onUploadImage?: (file: File) => Promise<UploadImageResult>;
  /**
   * Refresh display URLs for nodes that carry `fileId` (signed URL expiry).
   * Runs once per docId; does not trigger onChange/autosave.
   */
  resolveImageSrc?: (fileId: string) => Promise<string | null>;
  /** Expose editor instance (e.g. toolbar insert). */
  onEditorReady?: (editor: Editor | null) => void;
  /** Same-space pages for `[[` picker. Empty disables insert UX but still renders links. */
  pageLinkCandidates?: PageLinkCandidate[];
  /** Navigate when a pageLink chip is clicked. */
  onOpenPage?: (pageId: string) => void;
  /**
   * Ids of all live (not soft-deleted) pages in the space, including the current page.
   * Chips whose target is missing render as broken (T-53). Omit to treat every link as live.
   */
  livePageIds?: ReadonlySet<string>;
  /** Called when a broken pageLink chip is clicked (instead of `onOpenPage`). */
  onBrokenLink?: (pageId: string) => void;
  /** When false, skip pageLink extensions (default true). */
  enablePageLinks?: boolean;
  /** Space members for `@` user mention picker. */
  mentionCandidates?: UserMentionCandidate[];
  /** When false, skip userMention extensions (default true). */
  enableUserMentions?: boolean;
  /** When false, skip `/` slash menu (default true). */
  enableSlashCommands?: boolean;
  /** Slash「图片」：由宿主打开文件选择（与工具栏等价）。 */
  onSlashInsertImage?: () => void;
};

const SKIP_CHANGE_META = "kbSkipChange";

function emptyDoc(): JSONContent {
  return { type: "doc", content: [{ type: "paragraph" }] };
}

function normalizeContent(content: JSONContent | null | undefined): JSONContent {
  if (!content || typeof content !== "object") return emptyDoc();
  if (!("type" in content) || content.type !== "doc") {
    return emptyDoc();
  }
  return content;
}

function isImageFile(file: File): boolean {
  return file.type.startsWith("image/");
}

/** Compare docs ignoring ephemeral signed `src` when `fileId` is present. */
export function contentEqualsIgnoringSignedSrc(
  a: JSONContent,
  b: JSONContent,
): boolean {
  const strip = (node: JSONContent): unknown => {
    if (!node || typeof node !== "object") return node;
    const next: Record<string, unknown> = { ...node };
    if (Array.isArray(node.content)) {
      next.content = node.content.map((child) => strip(child as JSONContent));
    }
    if (node.type === "image" && node.attrs && typeof node.attrs === "object") {
      const attrs = { ...(node.attrs as Record<string, unknown>) };
      if (attrs.fileId) delete attrs.src;
      next.attrs = attrs;
    }
    return next;
  };
  return JSON.stringify(strip(a)) === JSON.stringify(strip(b));
}

export async function uploadAndInsertImage(
  editor: Editor,
  file: File,
  onUploadImage: (file: File) => Promise<UploadImageResult>,
) {
  const result = await onUploadImage(file);
  editor
    .chain()
    .focus()
    .insertContent({
      type: "image",
      attrs: {
        src: result.src,
        alt: result.alt ?? file.name,
        fileId: result.fileId,
      },
    })
    .run();
}

async function refreshImageSrcs(
  editor: Editor,
  resolveImageSrc: (fileId: string) => Promise<string | null>,
) {
  const targets: { pos: number; fileId: string }[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (node.type.name !== "image") return;
    const fileId = node.attrs.fileId as string | null | undefined;
    if (!fileId) return;
    targets.push({ pos, fileId });
  });

  if (targets.length === 0) return;

  const uniqueIds = [...new Set(targets.map((t) => t.fileId))];
  const urlById = new Map<string, string>();
  await Promise.all(
    uniqueIds.map(async (fileId) => {
      try {
        const url = await resolveImageSrc(fileId);
        if (url) urlById.set(fileId, url);
      } catch {
        // keep existing src
      }
    }),
  );

  let tr = editor.state.tr;
  let changed = false;
  for (const item of [...targets].reverse()) {
    const nextSrc = urlById.get(item.fileId);
    if (!nextSrc) continue;
    const node = tr.doc.nodeAt(item.pos);
    if (!node || node.type.name !== "image") continue;
    if (node.attrs.src === nextSrc) continue;
    tr = tr.setNodeMarkup(item.pos, undefined, {
      ...node.attrs,
      src: nextSrc,
    });
    changed = true;
  }

  if (!changed) return;
  tr.setMeta("preventUpdate", true);
  tr.setMeta(SKIP_CHANGE_META, true);
  tr.setMeta("addToHistory", false);
  editor.view.dispatch(tr);
}

export function DocumentEditor({
  docId,
  content = null,
  editable = true,
  placeholder,
  className,
  onChange,
  onUploadImage,
  resolveImageSrc,
  onEditorReady,
  pageLinkCandidates = [],
  onOpenPage,
  livePageIds,
  onBrokenLink,
  enablePageLinks = true,
  mentionCandidates = [],
  enableUserMentions = true,
  enableSlashCommands = true,
  onSlashInsertImage,
}: DocumentEditorProps) {
  const editorRef = useRef<Editor | null>(null);
  const uploadRef = useRef(onUploadImage);
  uploadRef.current = onUploadImage;
  const resolveRef = useRef(resolveImageSrc);
  resolveRef.current = resolveImageSrc;
  const editableRef = useRef(editable);
  editableRef.current = editable;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onEditorReadyRef = useRef(onEditorReady);
  onEditorReadyRef.current = onEditorReady;
  const pagesRef = useRef(pageLinkCandidates);
  pagesRef.current = pageLinkCandidates;
  const onOpenPageRef = useRef(onOpenPage);
  onOpenPageRef.current = onOpenPage;
  const livePageIdsRef = useRef(livePageIds);
  livePageIdsRef.current = livePageIds;
  const onBrokenLinkRef = useRef(onBrokenLink);
  onBrokenLinkRef.current = onBrokenLink;
  const membersRef = useRef(mentionCandidates);
  membersRef.current = mentionCandidates;
  const onSlashInsertImageRef = useRef(onSlashInsertImage);
  onSlashInsertImageRef.current = onSlashInsertImage;
  const refreshedDocRef = useRef<string | null>(null);
  /** Block autosave until initial signed-URL refresh finishes (or is skipped). */
  const readyForChangeRef = useRef(false);

  const editor = useEditor(
    {
      extensions: createEditorExtensions({
        placeholder,
        enablePageLinks,
        enableUserMentions,
        enableSlashCommands,
      }),
      content: normalizeContent(content),
      editable,
      immediatelyRender: false,
      editorProps: {
        handlePaste(_view, event) {
          const upload = uploadRef.current;
          const ed = editorRef.current;
          if (!upload || !editableRef.current || !ed) return false;
          const items = event.clipboardData?.items;
          if (!items) return false;
          const files: File[] = [];
          for (const item of items) {
            if (item.kind === "file") {
              const file = item.getAsFile();
              if (file && isImageFile(file)) files.push(file);
            }
          }
          if (files.length === 0) return false;
          event.preventDefault();
          void (async () => {
            for (const file of files) {
              await uploadAndInsertImage(ed, file, upload);
            }
          })();
          return true;
        },
        handleDrop(_view, event) {
          const upload = uploadRef.current;
          const ed = editorRef.current;
          if (!upload || !editableRef.current || !ed) return false;
          const fileList = event.dataTransfer?.files;
          if (!fileList?.length) return false;
          const files = Array.from(fileList).filter(isImageFile);
          if (files.length === 0) return false;
          event.preventDefault();
          void (async () => {
            for (const file of files) {
              await uploadAndInsertImage(ed, file, upload);
            }
          })();
          return true;
        },
      },
      onUpdate: ({ editor: ed, transaction }) => {
        if (transaction.getMeta(SKIP_CHANGE_META)) return;
        if (transaction.getMeta("preventUpdate")) return;
        if (!readyForChangeRef.current) return;
        onChangeRef.current?.(ed.getJSON());
      },
    },
    [docId],
  );

  useEffect(() => {
    editorRef.current = editor ?? null;
    onEditorReadyRef.current?.(editor ?? null);
    return () => {
      if (editorRef.current === editor) editorRef.current = null;
      onEditorReadyRef.current?.(null);
    };
  }, [editor]);

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(editable);
  }, [editor, editable]);

  // Feed page list + navigation into @tiptap/suggestion / pageLink node.
  useEffect(() => {
    if (!editor || !enablePageLinks) return;
    const storage = editor.storage.pageLink as PageLinkStorage | undefined;
    if (!storage) return;
    storage.getPages = () => pagesRef.current;
    storage.onOpenPage = (pageId) => onOpenPageRef.current?.(pageId);
    return () => {
      storage.onOpenPage = null;
      storage.getPages = () => [];
    };
  }, [editor, enablePageLinks]);

  // Per-editor broken-link wiring (T-53); not on shared extension storage.
  useEffect(() => {
    if (!editor || !enablePageLinks) return;
    setPageLinkHost(editor, {
      isLive: (pageId) => livePageIdsRef.current?.has(pageId) ?? true,
      onBrokenLink: (pageId) => onBrokenLinkRef.current?.(pageId),
    });
  }, [editor, enablePageLinks]);

  // Re-evaluate broken chips when the live page set changes (no transaction → no autosave).
  useEffect(() => {
    if (!editor || !enablePageLinks) return;
    refreshPageLinkViews(editor);
  }, [editor, enablePageLinks, livePageIds]);

  // Feed space members into @ userMention suggestion.
  useEffect(() => {
    if (!editor || !enableUserMentions) return;
    const storage = editor.storage.userMention as UserMentionStorage | undefined;
    if (!storage) return;
    storage.getMembers = () => membersRef.current;
    return () => {
      storage.getMembers = () => [];
    };
  }, [editor, enableUserMentions]);

  // Slash「图片」委托宿主文件选择。
  useEffect(() => {
    if (!editor || !enableSlashCommands) return;
    const storage = editor.storage.slashCommands as SlashCommandStorage | undefined;
    if (!storage) return;
    storage.onInsertImage = () => onSlashInsertImageRef.current?.();
    return () => {
      storage.onInsertImage = null;
    };
  }, [editor, enableSlashCommands]);

  const runSignedUrlRefresh = async (ed: Editor, id: string) => {
    readyForChangeRef.current = false;
    const resolve = resolveRef.current;
    if (!resolve) {
      refreshedDocRef.current = id;
      readyForChangeRef.current = true;
      return;
    }
    try {
      await refreshImageSrcs(ed, resolve);
    } finally {
      refreshedDocRef.current = id;
      readyForChangeRef.current = true;
    }
  };

  useEffect(() => {
    if (!editor || !docId) return;
    const next = normalizeContent(content);
    const current = editor.getJSON();
    if (contentEqualsIgnoringSignedSrc(current, next)) return;
    if (editor.isFocused) return;
    // Defer: setContent that creates NodeViews must not run inside React effect
    // (TipTap ReactRenderer would call flushSync → console error).
    const timer = window.setTimeout(() => {
      if (editor.isDestroyed) return;
      if (editor.isFocused) return;
      editor.commands.setContent(next, false);
      void runSignedUrlRefresh(editor, docId);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [editor, docId, content]);

  useEffect(() => {
    if (!editor || !docId) return;
    if (refreshedDocRef.current === docId) {
      readyForChangeRef.current = true;
      return;
    }
    let cancelled = false;
    void (async () => {
      await runSignedUrlRefresh(editor, docId);
      if (cancelled) readyForChangeRef.current = false;
    })();
    return () => {
      cancelled = true;
    };
  }, [editor, docId]);

  return <EditorContent editor={editor} className={className} />;
}
