/**
 * External href allowlist for TipTap Link (XSS: block javascript: etc.).
 * Allows http(s) absolute URLs and same-document relative refs (# / ? /path).
 */
export function isSafeExternalHref(href: string | null | undefined): boolean {
  if (href == null) return false;
  const trimmed = href.trim().replace(/[\u0000-\u001f\u007f]/g, "");
  if (!trimmed) return false;

  if (
    trimmed.startsWith("/") ||
    trimmed.startsWith("#") ||
    trimmed.startsWith("?")
  ) {
    return !/^[a-z][a-z0-9+.-]*:/i.test(trimmed);
  }

  if (trimmed.toLowerCase().startsWith("javascript:")) {
    return false;
  }

  try {
    const withScheme = trimmed.startsWith("//") ? `https:${trimmed}` : trimmed;
    const url = new URL(withScheme);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}
