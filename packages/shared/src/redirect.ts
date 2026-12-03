/**
 * Resolve a post-login `next` value to a same-origin path (pathname + search + hash).
 * Anything that resolves off-site — `//evil.com`, `/\evil.com`, `/<TAB>/evil.com`,
 * absolute or `javascript:` URLs — or fails to parse falls back to `/`.
 *
 * Compares the parsed origin instead of string prefixes because browsers normalize
 * backslashes and strip tab/newline characters before resolving.
 */
export function safeRedirectPath(
  raw: string | null | undefined,
  origin: string,
): string {
  if (!raw) return "/";
  try {
    const base = new URL(origin);
    const url = new URL(raw, base);
    if (url.origin !== base.origin) return "/";
    return `${url.pathname}${url.search}${url.hash}` || "/";
  } catch {
    return "/";
  }
}
