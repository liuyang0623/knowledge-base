"use client";

import { useEffect, useReducer } from "react";
import {
  addTableColumnAfter,
  addTableRowAfter,
  deleteTableColumn,
  deleteTableRow,
  insertDefaultTable,
  type Editor,
} from "@kb/editor";
import {
  Bold,
  BetweenHorizontalEnd,
  BetweenVerticalEnd,
  Code2,
  FileSymlink,
  Heading2,
  Heading3,
  ImageIcon,
  Italic,
  List,
  ListOrdered,
  ListTodo,
  Quote,
  Table2,
  TableColumnsSplit,
  TableRowsSplit,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

type EditorFormattingToolbarProps = {
  editor: Editor | null;
  editable: boolean;
  /** Mobile light-edit: marks + lists + inserts only. */
  compact?: boolean;
  uploading?: boolean;
  onInsertPageLink: () => void;
  onInsertImage: () => void;
  className?: string;
};

type ToolButtonProps = {
  label: string;
  active?: boolean;
  disabled?: boolean;
  compact?: boolean;
  onClick: () => void;
  children: React.ReactNode;
};

function ToolButton({
  label,
  active = false,
  disabled = false,
  compact = false,
  onClick,
  children,
}: ToolButtonProps) {
  return (
    <Button
      type="button"
      size={compact ? "icon-lg" : "icon"}
      variant="ghost"
      disabled={disabled}
      aria-label={label}
      aria-pressed={active}
      title={label}
      data-active={active || undefined}
      className={cn(
        "kb-editor-toolbar__btn text-muted-foreground hover:text-foreground",
        compact ? "min-h-9 min-w-9" : "size-8",
        active && "bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary",
      )}
      style={
        active
          ? {
              backgroundColor: "color-mix(in oklch, var(--primary) 12%, transparent)",
              color: "var(--primary)",
            }
          : undefined
      }
      onClick={onClick}
    >
      {children}
    </Button>
  );
}

function GroupDivider() {
  return (
    <Separator
      orientation="vertical"
      className="kb-editor-toolbar__sep mx-1 h-5 self-center data-vertical:h-5"
      style={{ width: 1, height: 18, backgroundColor: "var(--border)" }}
    />
  );
}

export function EditorFormattingToolbar({
  editor,
  editable,
  compact = false,
  uploading = false,
  onInsertPageLink,
  onInsertImage,
  className,
}: EditorFormattingToolbarProps) {
  const [, bump] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    if (!editor) return;
    const onUpdate = () => bump();
    editor.on("selectionUpdate", onUpdate);
    editor.on("transaction", onUpdate);
    return () => {
      editor.off("selectionUpdate", onUpdate);
      editor.off("transaction", onUpdate);
    };
  }, [editor]);

  if (!editable) return null;

  const ready = Boolean(editor);
  const inTable = editor?.isActive("table") ?? false;
  const run = (fn: (ed: Editor) => void) => {
    if (!editor) return;
    fn(editor);
    editor.view.focus();
  };

  return (
    <div
      role="toolbar"
      aria-label="格式工具栏"
      aria-disabled={!ready}
      className={cn(
        "kb-editor-toolbar sticky top-0 z-20 flex flex-wrap items-center gap-0.5 border-b border-border/80 px-2 py-1.5",
        "kb-glass-bar",
        className,
      )}
      style={{
        backgroundColor: "color-mix(in srgb, var(--card) 86%, transparent)",
        borderBottomColor: "color-mix(in oklch, var(--border) 80%, transparent)",
        WebkitBackdropFilter: "saturate(180%) blur(20px)",
        backdropFilter: "saturate(180%) blur(20px)",
      }}
    >
      <div className="kb-editor-toolbar__group flex items-center gap-0.5">
        <ToolButton
          label="粗体"
          compact={compact}
          disabled={!ready}
          active={editor?.isActive("bold") ?? false}
          onClick={() => run((ed) => ed.chain().focus().toggleBold().run())}
        >
          <Bold className="size-4" />
        </ToolButton>
        <ToolButton
          label="斜体"
          compact={compact}
          disabled={!ready}
          active={editor?.isActive("italic") ?? false}
          onClick={() => run((ed) => ed.chain().focus().toggleItalic().run())}
        >
          <Italic className="size-4" />
        </ToolButton>
      </div>

      {!compact ? (
        <>
          <GroupDivider />
          <div className="kb-editor-toolbar__group flex items-center gap-0.5">
            <ToolButton
              label="标题 2"
              disabled={!ready}
              active={editor?.isActive("heading", { level: 2 }) ?? false}
              onClick={() =>
                run((ed) => ed.chain().focus().toggleHeading({ level: 2 }).run())
              }
            >
              <Heading2 className="size-4" />
            </ToolButton>
            <ToolButton
              label="标题 3"
              disabled={!ready}
              active={editor?.isActive("heading", { level: 3 }) ?? false}
              onClick={() =>
                run((ed) => ed.chain().focus().toggleHeading({ level: 3 }).run())
              }
            >
              <Heading3 className="size-4" />
            </ToolButton>
          </div>
        </>
      ) : null}

      <GroupDivider />

      <div className="kb-editor-toolbar__group flex items-center gap-0.5">
        <ToolButton
          label="无序列表"
          compact={compact}
          disabled={!ready}
          active={editor?.isActive("bulletList") ?? false}
          onClick={() => run((ed) => ed.chain().focus().toggleBulletList().run())}
        >
          <List className="size-4" />
        </ToolButton>
        <ToolButton
          label="有序列表"
          compact={compact}
          disabled={!ready}
          active={editor?.isActive("orderedList") ?? false}
          onClick={() => run((ed) => ed.chain().focus().toggleOrderedList().run())}
        >
          <ListOrdered className="size-4" />
        </ToolButton>
        <ToolButton
          label="待办列表"
          compact={compact}
          disabled={!ready}
          active={editor?.isActive("taskList") ?? false}
          onClick={() => run((ed) => ed.chain().focus().toggleTaskList().run())}
        >
          <ListTodo className="size-4" />
        </ToolButton>
      </div>

      {!compact ? (
        <>
          <GroupDivider />
          <div className="kb-editor-toolbar__group flex items-center gap-0.5">
            <ToolButton
              label="代码块"
              disabled={!ready}
              active={editor?.isActive("codeBlock") ?? false}
              onClick={() =>
                run((ed) => ed.chain().focus().toggleCodeBlock().run())
              }
            >
              <Code2 className="size-4" />
            </ToolButton>
            <ToolButton
              label="引用"
              disabled={!ready}
              active={editor?.isActive("blockquote") ?? false}
              onClick={() =>
                run((ed) => ed.chain().focus().toggleBlockquote().run())
              }
            >
              <Quote className="size-4" />
            </ToolButton>
          </div>
        </>
      ) : null}

      {!compact ? (
        <>
          <GroupDivider />
          <div className="kb-editor-toolbar__group flex items-center gap-0.5">
            <ToolButton
              label="插入表格"
              disabled={!ready}
              active={inTable}
              onClick={() => run((ed) => insertDefaultTable(ed))}
            >
              <Table2 className="size-4" />
            </ToolButton>
            {inTable ? (
              <>
                <ToolButton
                  label="在下方增加行"
                  disabled={!ready}
                  onClick={() => run((ed) => addTableRowAfter(ed))}
                >
                  <BetweenHorizontalEnd className="size-4" />
                </ToolButton>
                <ToolButton
                  label="删除当前行"
                  disabled={!ready}
                  onClick={() => run((ed) => deleteTableRow(ed))}
                >
                  <TableRowsSplit className="size-4" />
                </ToolButton>
                <ToolButton
                  label="在右侧增加列"
                  disabled={!ready}
                  onClick={() => run((ed) => addTableColumnAfter(ed))}
                >
                  <BetweenVerticalEnd className="size-4" />
                </ToolButton>
                <ToolButton
                  label="删除当前列"
                  disabled={!ready}
                  onClick={() => run((ed) => deleteTableColumn(ed))}
                >
                  <TableColumnsSplit className="size-4" />
                </ToolButton>
              </>
            ) : null}
          </div>
        </>
      ) : null}

      <GroupDivider />

      <div className="kb-editor-toolbar__group flex items-center gap-0.5">
        <ToolButton
          label="插入页面链接"
          compact={compact}
          disabled={!ready}
          onClick={onInsertPageLink}
        >
          <FileSymlink className="size-4" />
        </ToolButton>
        <ToolButton
          label={uploading ? "上传中…" : "插入图片"}
          compact={compact}
          disabled={!ready || uploading}
          onClick={onInsertImage}
        >
          <ImageIcon className="size-4" />
        </ToolButton>
      </div>
    </div>
  );
}
