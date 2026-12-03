"use client";

import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import type { SuggestionKeyDownProps, SuggestionProps } from "@tiptap/suggestion";
import type { UserMentionCandidate } from "./user-mention";

export type UserMentionListRef = {
  onKeyDown: (props: SuggestionKeyDownProps) => boolean;
};

function initialOf(label: string): string {
  const t = label.trim();
  return t ? (Array.from(t)[0] ?? "?").toUpperCase() : "?";
}

/** Small avatar: image when available, initial when missing or the image fails (T-13). */
function MentionAvatar({ label, avatarUrl }: { label: string; avatarUrl?: string | null }) {
  // Remember which URL failed, so a new URL retries without a reset effect.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (avatarUrl && failedUrl !== avatarUrl) {
    return (
      <img
        className="kb-user-mention-menu__avatar"
        src={avatarUrl}
        alt=""
        onError={() => setFailedUrl(avatarUrl)}
      />
    );
  }
  return (
    <span className="kb-user-mention-menu__avatar is-fallback" aria-hidden>
      {initialOf(label)}
    </span>
  );
}

/** Dropdown rendered by @tiptap/suggestion via ReactRenderer + tippy. */
export const UserMentionList = forwardRef<
  UserMentionListRef,
  SuggestionProps<UserMentionCandidate>
>(function UserMentionList(props, ref) {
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
      <div className="kb-user-mention-menu" role="listbox">
        <div className="kb-user-mention-menu__empty">无匹配成员</div>
      </div>
    );
  }

  return (
    <div className="kb-user-mention-menu" role="listbox">
      {props.items.map((item, i) => (
        <button
          key={item.id}
          type="button"
          role="option"
          aria-selected={i === index}
          className={`kb-user-mention-menu__item${i === index ? " is-active" : ""}`}
          onMouseDown={(e) => {
            e.preventDefault();
            select(i);
          }}
        >
          <MentionAvatar label={item.label} avatarUrl={item.avatarUrl} />
          <span className="kb-user-mention-menu__label">@{item.label}</span>
        </button>
      ))}
    </div>
  );
});
