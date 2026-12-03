"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useState,
} from "react";
import type { SuggestionKeyDownProps, SuggestionProps } from "@tiptap/suggestion";
import type { PageLinkCandidate } from "./page-link";

export type PageLinkListRef = {
  onKeyDown: (props: SuggestionKeyDownProps) => boolean;
};

/** Dropdown rendered by @tiptap/suggestion via ReactRenderer + tippy. */
export const PageLinkList = forwardRef<
  PageLinkListRef,
  SuggestionProps<PageLinkCandidate>
>(function PageLinkList(props, ref) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [props.items, props.query]);

  const select = (i: number) => {
    const item = props.items[i];
    if (!item) return;
    // setTimeout (not microtask): run after React finishes the event/render
    // pass so tippy onExit + insert don't hit flushSync warnings.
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
      <div className="kb-page-link-menu" role="listbox">
        <div className="kb-page-link-menu__empty">无匹配页面</div>
      </div>
    );
  }

  return (
    <div className="kb-page-link-menu" role="listbox">
      {props.items.map((item, i) => (
        <button
          key={item.id}
          type="button"
          role="option"
          aria-selected={i === index}
          className={`kb-page-link-menu__item${i === index ? " is-active" : ""}`}
          onMouseDown={(e) => {
            // TipTap pattern: select on mousedown + preventDefault keeps editor focus.
            e.preventDefault();
            select(i);
          }}
        >
          {item.title}
        </button>
      ))}
    </div>
  );
});
