"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Search } from "lucide-react";
import type { SearchHit } from "@kb/shared";

import { useSpaceSearch } from "@/hooks/use-space-search";
import { HighlightText } from "@/components/ui/highlight-text";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type SpaceSearchBoxProps = {
  spaceId: string | null;
  onSelectPage: (pageId: string) => void;
  /** When false, input stays decorative and never calls the API. */
  enabled?: boolean;
  className?: string;
  inputClassName?: string;
  placeholder?: string;
};

export function SpaceSearchBox({
  spaceId,
  onSelectPage,
  enabled = true,
  className,
  inputClassName,
  placeholder = "搜索",
}: SpaceSearchBoxProps) {
  const listId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const active = Boolean(enabled && spaceId);
  const { results, loading } = useSpaceSearch(active ? spaceId : null, query);
  const trimmed = query.trim();
  const showPanel = active && open && trimmed.length > 0;

  useEffect(() => {
    if (!showPanel) return;

    function onDocPointer(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onDocPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [showPanel]);

  function pick(hit: SearchHit) {
    onSelectPage(hit.id);
    setQuery("");
    setOpen(false);
  }

  return (
    <div ref={rootRef} className={cn("relative w-full", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
      <Input
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        disabled={!active}
        className={cn(
          "h-8 rounded-full border-0 bg-muted/90 pl-8 shadow-none focus-visible:ring-1",
          inputClassName,
        )}
        placeholder={placeholder}
        aria-label="空间内搜索"
        aria-autocomplete="list"
        aria-controls={showPanel ? listId : undefined}
        aria-expanded={showPanel}
        role="combobox"
      />
      {showPanel ? (
        <div
          id={listId}
          role="listbox"
          className="absolute top-[calc(100%+6px)] right-0 left-0 z-50 overflow-hidden rounded-xl border border-border/80 bg-popover shadow-md"
        >
          {loading && results.length === 0 ? (
            <p className="px-3 py-2.5 text-[13px] text-muted-foreground">
              搜索中…
            </p>
          ) : results.length === 0 ? (
            <p className="px-3 py-2.5 text-[13px] text-muted-foreground">
              无匹配页面
            </p>
          ) : (
            <ul className="max-h-64 overflow-auto py-1">
              {results.map((hit) => (
                <li key={hit.id}>
                  <button
                    type="button"
                    role="option"
                    // No keyboard highlight in this list, so no option is "selected".
                    aria-selected={false}
                    className="flex w-full flex-col gap-0.5 px-3 py-2 text-left hover:bg-muted/80"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pick(hit)}
                  >
                    <span className="truncate text-[13px] font-medium">
                      <HighlightText text={hit.title} query={trimmed} />
                    </span>
                    {hit.snippet ? (
                      <span className="line-clamp-2 text-[12px] leading-snug text-muted-foreground">
                        <HighlightText text={hit.snippet} query={trimmed} />
                      </span>
                    ) : null}
                    <span className="truncate text-[11px] text-muted-foreground/80">
                      {new Date(hit.updatedAt).toLocaleString()}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
