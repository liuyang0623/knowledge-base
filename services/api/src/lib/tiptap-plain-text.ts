/** TipTap JSON node shape we care about (loose). */
type JsonNode = {
  type?: unknown;
  text?: unknown;
  attrs?: Record<string, unknown> | null;
  content?: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * Recursively extract readable plain text from TipTap JSON.
 * - `text` nodes → text
 * - `pageLink` → attrs.title
 * - `image` → skip src (no URL noise)
 */
export function plainTextFromTipTap(contentJson: unknown): string {
  const parts: string[] = [];

  const walk = (node: unknown) => {
    if (Array.isArray(node)) {
      for (const child of node) walk(child);
      return;
    }
    if (!isRecord(node)) return;

    const n = node as JsonNode;

    if (n.type === "text" && typeof n.text === "string" && n.text.length > 0) {
      parts.push(n.text);
    }

    if (n.type === "pageLink") {
      const title = n.attrs?.title;
      if (typeof title === "string" && title.length > 0) {
        parts.push(title);
      }
    }

    // image / hardBreak / etc.: no text from attrs; still walk children if any
    if (Array.isArray(n.content)) {
      for (const child of n.content) walk(child);
    }
  };

  walk(contentJson);
  return parts.join(" ").replace(/\s+/g, " ").trim();
}

/** Combined search corpus: title + newline + body plain text. */
export function buildPageSearchText(
  title: string,
  contentJson: unknown,
): string {
  const body = plainTextFromTipTap(contentJson);
  if (!body) return title;
  return `${title}\n${body}`;
}

/** Escape `%`, `_`, and `#` for PostgreSQL ILIKE ... ESCAPE '#'. */
export function escapeIlikePattern(q: string): string {
  return q.replace(/#/g, "##").replace(/%/g, "#%").replace(/_/g, "#_");
}
