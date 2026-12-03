"use client";

import type { ReactNodeViewProps } from "@tiptap/react";
import { NodeViewContent, NodeViewWrapper } from "@tiptap/react";

import {
  CODE_LANGUAGE_OPTIONS,
  normalizeCodeLanguage,
} from "./code-languages";

export function CodeBlockView({
  node,
  updateAttributes,
  editor,
}: ReactNodeViewProps) {
  const language = normalizeCodeLanguage(
    (node.attrs.language as string | null | undefined) ?? null,
  );
  const editable = editor.isEditable;
  const label =
    CODE_LANGUAGE_OPTIONS.find((o) => o.id === language)?.label ?? language;

  return (
    <NodeViewWrapper
      className="kb-code-block"
      data-language={language}
      style={{
        position: "relative",
        margin: "0.75rem 0",
      }}
    >
      <div
        className="kb-code-block__toolbar"
        contentEditable={false}
        style={{
          position: "absolute",
          top: 8,
          right: 8,
          zIndex: 1,
          display: "flex",
          alignItems: "center",
          gap: 6,
        }}
      >
        {editable ? (
          <select
            className="kb-code-block__lang"
            aria-label="代码块语言"
            value={language}
            onMouseDown={(e) => e.stopPropagation()}
            onChange={(e) => {
              updateAttributes({
                language: normalizeCodeLanguage(e.target.value),
              });
            }}
            style={{
              height: 28,
              minHeight: 28,
              borderRadius: 6,
              border: "1px solid color-mix(in oklch, var(--border) 80%, transparent)",
              background: "color-mix(in oklch, var(--background) 92%, transparent)",
              color: "var(--foreground)",
              fontSize: 12,
              padding: "0 8px",
              outline: "none",
              cursor: "pointer",
            }}
          >
            {CODE_LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        ) : (
          <span
            className="kb-code-block__lang-label"
            style={{
              fontSize: 11,
              lineHeight: "28px",
              padding: "0 8px",
              borderRadius: 6,
              color: "var(--muted-foreground)",
              background: "color-mix(in oklch, var(--muted) 55%, transparent)",
            }}
          >
            {label}
          </span>
        )}
      </div>
      <pre
        className="kb-code-block__pre"
        style={{
          margin: 0,
          paddingTop: "2.25rem",
        }}
      >
        <NodeViewContent as="code" className={`language-${language} hljs`} />
      </pre>
    </NodeViewWrapper>
  );
}
