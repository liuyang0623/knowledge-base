export type SlashCommandId =
  | "heading1"
  | "heading2"
  | "heading3"
  | "bulletList"
  | "orderedList"
  | "taskList"
  | "codeBlock"
  | "blockquote"
  | "horizontalRule"
  | "table"
  | "image"
  | "pageLink";

export type SlashCommandItem = {
  id: SlashCommandId;
  title: string;
  hint?: string;
  keywords: string[];
};

export const SLASH_COMMANDS: SlashCommandItem[] = [
  {
    id: "heading1",
    title: "标题 1",
    hint: "H1",
    keywords: ["h1", "heading", "title", "标题"],
  },
  {
    id: "heading2",
    title: "标题 2",
    hint: "H2",
    keywords: ["h2", "heading", "标题"],
  },
  {
    id: "heading3",
    title: "标题 3",
    hint: "H3",
    keywords: ["h3", "heading", "标题"],
  },
  {
    id: "bulletList",
    title: "无序列表",
    hint: "•",
    keywords: ["ul", "bullet", "list", "无序", "列表"],
  },
  {
    id: "orderedList",
    title: "有序列表",
    hint: "1.",
    keywords: ["ol", "ordered", "number", "有序", "列表"],
  },
  {
    id: "taskList",
    title: "待办列表",
    hint: "☐",
    keywords: ["todo", "task", "checkbox", "待办", "任务"],
  },
  {
    id: "codeBlock",
    title: "代码块",
    hint: "```",
    keywords: ["code", "代码", "pre"],
  },
  {
    id: "blockquote",
    title: "引用",
    hint: ">",
    keywords: ["quote", "blockquote", "引用"],
  },
  {
    id: "horizontalRule",
    title: "分割线",
    hint: "---",
    keywords: ["hr", "divider", "分割", "分隔"],
  },
  {
    id: "table",
    title: "表格",
    hint: "3×3",
    keywords: ["table", "grid", "表格", "表"],
  },
  {
    id: "pageLink",
    title: "页面链接",
    hint: "[[",
    keywords: ["page", "link", "wiki", "页面", "链接"],
  },
  {
    id: "image",
    title: "图片",
    hint: "img",
    keywords: ["image", "img", "photo", "图片"],
  },
];

export function filterSlashCommands(
  query: string,
  items: SlashCommandItem[] = SLASH_COMMANDS,
): SlashCommandItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter((item) => {
    if (item.title.toLowerCase().includes(q)) return true;
    if (item.id.toLowerCase().includes(q)) return true;
    return item.keywords.some((k) => k.toLowerCase().includes(q));
  });
}
