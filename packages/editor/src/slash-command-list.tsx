"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useState,
  type CSSProperties,
} from "react";
import type { SuggestionKeyDownProps, SuggestionProps } from "@tiptap/suggestion";
import type { SlashCommandItem } from "./slash-commands-data";

export type SlashCommandListRef = {
  onKeyDown: (props: SuggestionKeyDownProps) => boolean;
};

/** Inline styles so the menu still looks correct if host CSS is late/missing. */
const menuStyle: CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 2,
  boxSizing: "border-box",
  minWidth: 220,
  maxWidth: 280,
  maxHeight: 280,
  overflowY: "auto",
  margin: 0,
  padding: 4,
  border: "1px solid var(--border, #e5e7eb)",
  borderRadius: 10,
  background: "var(--card, #ffffff)",
  color: "var(--foreground, #111827)",
  boxShadow: "0 10px 28px rgba(15, 23, 42, 0.14)",
};

const itemStyle: CSSProperties = {
  display: "flex",
  width: "100%",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  boxSizing: "border-box",
  margin: 0,
  padding: "8px 10px",
  border: 0,
  borderRadius: 8,
  background: "transparent",
  color: "inherit",
  font: "inherit",
  fontSize: 14,
  lineHeight: 1.35,
  textAlign: "left",
  cursor: "pointer",
};

const itemActiveStyle: CSSProperties = {
  ...itemStyle,
  background: "var(--muted, #f3f4f6)",
};

const hintStyle: CSSProperties = {
  flexShrink: 0,
  fontSize: 12,
  color: "var(--muted-foreground, #6b7280)",
};

const emptyStyle: CSSProperties = {
  padding: "8px 10px",
  fontSize: 13,
  color: "var(--muted-foreground, #6b7280)",
};

/** Dropdown rendered by @tiptap/suggestion via ReactRenderer + tippy. */
export const SlashCommandList = forwardRef<
  SlashCommandListRef,
  SuggestionProps<SlashCommandItem>
>(function SlashCommandList(props, ref) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [props.items, props.query]);

  const select = (i: number) => {
    const item = props.items[i];
    if (!item) return;
    window.setTimeout(() => props.command(item), 0);
  };

  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }) => {
      if (event.key === "ArrowUp") {
        if (!props.items.length) return true;
        setIndex((v) => (v + props.items.length - 1) % props.items.length);
        return true;
      }
      if (event.key === "ArrowDown") {
        if (!props.items.length) return true;
        setIndex((v) => (v + 1) % props.items.length);
        return true;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        if (!props.items.length) return true;
        select(index);
        return true;
      }
      return false;
    },
  }));

  if (!props.items.length) {
    return (
      <div className="kb-slash-menu" role="listbox" style={menuStyle}>
        <div className="kb-slash-menu__empty" style={emptyStyle}>
          无匹配命令
        </div>
      </div>
    );
  }

  return (
    <div className="kb-slash-menu" role="listbox" style={menuStyle}>
      {props.items.map((item, i) => {
        const active = i === index;
        return (
          <button
            key={item.id}
            type="button"
            role="option"
            aria-selected={active}
            className={`kb-slash-menu__item${active ? " is-active" : ""}`}
            style={active ? itemActiveStyle : itemStyle}
            onMouseEnter={() => setIndex(i)}
            onMouseDown={(e) => {
              e.preventDefault();
              select(i);
            }}
          >
            <span className="kb-slash-menu__title">{item.title}</span>
            {item.hint ? (
              <span className="kb-slash-menu__hint" style={hintStyle}>
                {item.hint}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
});
