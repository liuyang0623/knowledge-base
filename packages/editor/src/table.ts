import type { Editor } from "@tiptap/core";
import Table from "@tiptap/extension-table";
import TableCell from "@tiptap/extension-table-cell";
import TableHeader from "@tiptap/extension-table-header";
import TableRow from "@tiptap/extension-table-row";

export const KbTable = Table.configure({
  resizable: false,
  HTMLAttributes: {
    class: "kb-table",
  },
});

export const kbTableExtensions = [KbTable, TableRow, TableHeader, TableCell];

/** Insert a default 3×3 table with header row. */
export function insertDefaultTable(
  editor: Editor,
  options?: { rows?: number; cols?: number; withHeaderRow?: boolean },
): boolean {
  const rows = options?.rows ?? 3;
  const cols = options?.cols ?? 3;
  const withHeaderRow = options?.withHeaderRow ?? true;
  return editor
    .chain()
    .focus()
    .insertTable({ rows, cols, withHeaderRow })
    .run();
}

export function addTableRowAfter(editor: Editor): boolean {
  if (!editor.isActive("table")) return false;
  return editor.chain().focus().addRowAfter().run();
}

export function addTableColumnAfter(editor: Editor): boolean {
  if (!editor.isActive("table")) return false;
  return editor.chain().focus().addColumnAfter().run();
}

export function deleteTableRow(editor: Editor): boolean {
  if (!editor.isActive("table")) return false;
  return editor.chain().focus().deleteRow().run();
}

export function deleteTableColumn(editor: Editor): boolean {
  if (!editor.isActive("table")) return false;
  return editor.chain().focus().deleteColumn().run();
}
