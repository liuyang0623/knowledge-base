/**
 * Markdown input-rule inventory for F-EDT-06 / T-32.
 * Most rules come from TipTap StarterKit + TaskItem; fences from KbCodeBlock.
 */

/** Backtick fence: ``` or ```lang then space/newline. Language = [a-z]+ (TipTap). */
export const codeFenceBacktickRegex = /^```([a-z]+)?[\s\n]$/;

/** Tilde fence: ~~~ or ~~~lang. */
export const codeFenceTildeRegex = /^~~~([a-z]+)?[\s\n]$/;

export type MarkdownShortcutKind =
  | "heading"
  | "bulletList"
  | "orderedList"
  | "taskItem"
  | "blockquote"
  | "horizontalRule"
  | "codeBlock"
  | "bold"
  | "italic"
  | "code";

export type MarkdownShortcutEntry = {
  kind: MarkdownShortcutKind;
  /** Human trigger examples. */
  triggers: string[];
  source: "starter-kit" | "task-item" | "kb-code-block";
};

/** Enabled shortcut set (documentation + tests). */
export const MARKDOWN_SHORTCUTS: readonly MarkdownShortcutEntry[] = [
  {
    kind: "heading",
    triggers: ["# ", "## ", "### "],
    source: "starter-kit",
  },
  {
    kind: "bulletList",
    triggers: ["- ", "* "],
    source: "starter-kit",
  },
  {
    kind: "orderedList",
    triggers: ["1. "],
    source: "starter-kit",
  },
  {
    kind: "taskItem",
    triggers: ["[ ] ", "[x] "],
    source: "task-item",
  },
  {
    kind: "blockquote",
    triggers: ["> "],
    source: "starter-kit",
  },
  {
    kind: "horizontalRule",
    triggers: ["---", "***"],
    source: "starter-kit",
  },
  {
    kind: "codeBlock",
    triggers: ["``` ", "```js ", "~~~ "],
    source: "kb-code-block",
  },
  {
    kind: "bold",
    triggers: ["**text**", "__text__"],
    source: "starter-kit",
  },
  {
    kind: "italic",
    triggers: ["*text*", "_text_"],
    source: "starter-kit",
  },
  {
    kind: "code",
    triggers: ["`code`"],
    source: "starter-kit",
  },
] as const;

/** Extract fence language group from a completed fence input (incl. trailing space). */
export function matchCodeFenceLanguage(input: string): string | null | undefined {
  const bt = codeFenceBacktickRegex.exec(input);
  if (bt) return bt[1] ?? null;
  const td = codeFenceTildeRegex.exec(input);
  if (td) return td[1] ?? null;
  return undefined;
}
