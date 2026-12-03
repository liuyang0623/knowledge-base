/** First character of a display name, upper-cased; "?" when empty. Used as avatar fallback. */
export function initialOf(name: string | null | undefined): string {
  const t = name?.trim();
  if (!t) return "?";
  // Array.from keeps emoji / surrogate pairs intact.
  return (Array.from(t)[0] ?? "?").toUpperCase();
}
