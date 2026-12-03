/** Whitelist of code-block languages for highlighting (T-36 / F-EDT-10). */

export type CodeLanguageOption = {
  id: string;
  label: string;
};

export const CODE_LANGUAGE_OPTIONS: readonly CodeLanguageOption[] = [
  { id: "plaintext", label: "Plain text" },
  { id: "javascript", label: "JavaScript" },
  { id: "typescript", label: "TypeScript" },
  { id: "json", label: "JSON" },
  { id: "bash", label: "Bash" },
  { id: "python", label: "Python" },
  { id: "go", label: "Go" },
  { id: "java", label: "Java" },
  { id: "sql", label: "SQL" },
  { id: "html", label: "HTML" },
  { id: "css", label: "CSS" },
  { id: "yaml", label: "YAML" },
  { id: "markdown", label: "Markdown" },
  { id: "rust", label: "Rust" },
] as const;

const ALIASES: Record<string, string> = {
  text: "plaintext",
  plain: "plaintext",
  txt: "plaintext",
  js: "javascript",
  jsx: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  ts: "typescript",
  tsx: "typescript",
  sh: "bash",
  shell: "bash",
  zsh: "bash",
  py: "python",
  golang: "go",
  yml: "yaml",
  md: "markdown",
  htm: "html",
};

const ALLOWED = new Set(CODE_LANGUAGE_OPTIONS.map((o) => o.id));

/**
 * Map user/fence language ids onto the whitelist.
 * Unknown or empty → `plaintext`.
 */
export function normalizeCodeLanguage(raw: string | null | undefined): string {
  if (raw == null) return "plaintext";
  const key = String(raw).trim().toLowerCase();
  if (!key) return "plaintext";
  const mapped = ALIASES[key] ?? key;
  return ALLOWED.has(mapped) ? mapped : "plaintext";
}

export function isAllowedCodeLanguage(id: string): boolean {
  return ALLOWED.has(id);
}
