import { Fragment } from "react";

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

type HighlightTextProps = {
  text: string;
  query: string;
};

/**
 * Wrap case-insensitive literal matches of `query` in `<mark>` (T-62).
 * Renders text nodes only — never HTML strings.
 */
export function HighlightText({ text, query }: HighlightTextProps) {
  const needle = query.trim();
  if (!needle) return <>{text}</>;

  // A capturing split puts matches at odd indexes.
  const parts = text.split(new RegExp(`(${escapeRegExp(needle)})`, "gi"));
  return (
    <>
      {parts.map((part, i) =>
        i % 2 === 1 ? (
          <mark key={i} className="kb-search-mark">
            {part}
          </mark>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}
