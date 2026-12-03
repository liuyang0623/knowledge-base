/** Characters kept before the match start. */
const SNIPPET_BEFORE = 40;
/** Max snippet length in code points (excluding ellipses). */
const SNIPPET_MAX = 120;
const ELLIPSIS = "…";

/**
 * Plain-text excerpt around the first case-insensitive occurrence of `q` in the
 * body part of `search_text` (`title + "\n" + body`). Returns null when the page
 * has no body or `q` only matches the title. Never returns HTML (T-62).
 */
export function buildSearchSnippet(searchText: string, q: string): string | null {
  const needle = q.trim();
  if (!needle) return null;
  const newline = searchText.indexOf("\n");
  if (newline < 0) return null;

  // Code points, so emoji / surrogate pairs are never split.
  const body = Array.from(searchText.slice(newline + 1));
  const needleChars = Array.from(needle.toLowerCase());
  if (body.length === 0 || needleChars.length > body.length) return null;

  const lowered = body.map((ch) => ch.toLowerCase());
  let at = -1;
  for (let i = 0; i + needleChars.length <= lowered.length; i++) {
    let ok = true;
    for (let j = 0; j < needleChars.length; j++) {
      if (lowered[i + j] !== needleChars[j]) {
        ok = false;
        break;
      }
    }
    if (ok) {
      at = i;
      break;
    }
  }
  if (at < 0) return null;

  let start = Math.max(0, at - SNIPPET_BEFORE);
  let end = Math.min(body.length, start + SNIPPET_MAX);
  // Keep the whole match visible and use the full window near the end.
  end = Math.max(end, Math.min(body.length, at + needleChars.length));
  start = Math.max(0, Math.min(start, end - SNIPPET_MAX));

  const text = body.slice(start, end).join("").trim();
  return `${start > 0 ? ELLIPSIS : ""}${text}${end < body.length ? ELLIPSIS : ""}`;
}
