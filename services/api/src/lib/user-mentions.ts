/** TipTap JSON node shape we care about (loose). */
type JsonNode = {
  type?: unknown;
  attrs?: Record<string, unknown> | null;
  content?: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * Recursively collect TipTap `userMention` attrs.userId values (deduped).
 */
export function extractUserMentionIds(contentJson: unknown): string[] {
  const ids = new Set<string>();

  const walk = (node: unknown) => {
    if (Array.isArray(node)) {
      for (const child of node) walk(child);
      return;
    }
    if (!isRecord(node)) return;

    const n = node as JsonNode;
    if (n.type === "userMention") {
      const userId = n.attrs?.userId;
      if (typeof userId === "string" && userId.length > 0) {
        ids.add(userId);
      }
    }

    if (Array.isArray(n.content)) {
      for (const child of n.content) walk(child);
    }
  };

  walk(contentJson);
  return [...ids];
}

/** Newly added mention userIds in `next` relative to `prev`. */
export function diffUserMentionIds(
  prevContentJson: unknown,
  nextContentJson: unknown,
): string[] {
  const prev = new Set(extractUserMentionIds(prevContentJson));
  return extractUserMentionIds(nextContentJson).filter((id) => !prev.has(id));
}
