"use client";

import {
  Extension,
  Node,
  mergeAttributes,
  type Editor,
  type NodeViewRenderer,
  type NodeViewRendererProps,
} from "@tiptap/core";
import { PluginKey } from "@tiptap/pm/state";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { ResolvedPos } from "@tiptap/pm/model";
import { ReactRenderer } from "@tiptap/react";
import Suggestion, {
  type SuggestionProps,
  type SuggestionKeyDownProps,
} from "@tiptap/suggestion";
import tippy, { type Instance as TippyInstance, type Props as TippyProps } from "tippy.js";
import { PageLinkList, type PageLinkListRef } from "./page-link-list";

export type PageLinkCandidate = {
  id: string;
  title: string;
};

export type PageLinkStorage = {
  onOpenPage: ((pageId: string) => void) | null;
  getPages: () => PageLinkCandidate[];
};

export const BROKEN_PAGE_LINK_LABEL = "目标页面已删除";

/**
 * Per-editor broken-link state (T-53). Kept outside extension storage because
 * Tiptap v2 evaluates `addStorage` once per `Node.create()`, so storage is shared
 * by every editor instance (e.g. desktop + mobile shells mounted together).
 */
type PageLinkHost = {
  /** Whether the target page is live; defaults to true until the host wires it. */
  isLive: (pageId: string) => boolean;
  /** Called instead of `onOpenPage` when a broken chip is clicked. */
  onBrokenLink: ((pageId: string) => void) | null;
  views: Set<{ refresh: () => void }>;
};

const pageLinkHosts = new WeakMap<Editor, PageLinkHost>();

function getPageLinkHost(editor: Editor): PageLinkHost {
  let host = pageLinkHosts.get(editor);
  if (!host) {
    host = { isLive: () => true, onBrokenLink: null, views: new Set() };
    pageLinkHosts.set(editor, host);
  }
  return host;
}

/** Wire broken-link detection for one editor and refresh its mounted chips. */
export function setPageLinkHost(
  editor: Editor,
  config: {
    isLive: (pageId: string) => boolean;
    onBrokenLink: ((pageId: string) => void) | null;
  },
) {
  const host = getPageLinkHost(editor);
  host.isLive = config.isLive;
  host.onBrokenLink = config.onBrokenLink;
  refreshPageLinkViews(editor);
}

/** Re-evaluate broken state on this editor's pageLink chips (no transaction, no autosave). */
export function refreshPageLinkViews(editor: Editor) {
  getPageLinkHost(editor).views.forEach((view) => view.refresh());
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    pageLink: {
      insertPageLink: (attrs: { pageId: string; title: string }) => ReturnType;
    };
  }
}

/**
 * Vanilla DOM node view — avoids ReactNodeViewRenderer flushSync when inserting
 * a pageLink from the suggestion picker (React event / effect cycle).
 */
function createPageLinkNodeView(): NodeViewRenderer {
  return ({ node: initialNode, editor }: NodeViewRendererProps) => {
    let current = initialNode;
    const dom = document.createElement("span");
    dom.className = "kb-page-link";
    dom.setAttribute("data-page-id", String(current.attrs.pageId ?? ""));
    if (current.attrs.title) {
      dom.setAttribute("data-title", String(current.attrs.title));
    }

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "kb-page-link__btn";
    btn.contentEditable = "false";
    btn.textContent = (current.attrs.title as string) || "页面";

    const host = getPageLinkHost(editor);

    const isBroken = () => {
      const pageId = current.attrs.pageId as string | null;
      if (!pageId) return true;
      return !host.isLive(pageId);
    };

    const applyBrokenState = () => {
      const broken = isBroken();
      dom.classList.toggle("kb-page-link--broken", broken);
      if (broken) {
        dom.setAttribute("data-broken", "true");
        btn.title = BROKEN_PAGE_LINK_LABEL;
        btn.setAttribute(
          "aria-label",
          `${btn.textContent ?? ""}（${BROKEN_PAGE_LINK_LABEL}）`,
        );
      } else {
        dom.removeAttribute("data-broken");
        btn.removeAttribute("title");
        btn.removeAttribute("aria-label");
      }
    };

    btn.addEventListener("mousedown", (e) => {
      e.preventDefault();
    });
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const pageId = current.attrs.pageId as string | null;
      if (isBroken()) {
        host.onBrokenLink?.(pageId ?? "");
        return;
      }
      if (!pageId) return;
      const storage = editor.storage.pageLink as PageLinkStorage | undefined;
      storage?.onOpenPage?.(pageId);
    });

    dom.appendChild(btn);
    applyBrokenState();

    const view = { refresh: applyBrokenState };
    host.views.add(view);

    return {
      dom,
      destroy: () => {
        host.views.delete(view);
      },
      selectNode: () => {
        dom.classList.add("is-selected");
      },
      deselectNode: () => {
        dom.classList.remove("is-selected");
      },
      update: (updated: ProseMirrorNode) => {
        if (updated.type.name !== "pageLink") return false;
        current = updated;
        const title = (updated.attrs.title as string) || "页面";
        const pageId = String(updated.attrs.pageId ?? "");
        btn.textContent = title;
        dom.setAttribute("data-page-id", pageId);
        if (updated.attrs.title) {
          dom.setAttribute("data-title", String(updated.attrs.title));
        } else {
          dom.removeAttribute("data-title");
        }
        applyBrokenState();
        return true;
      },
    };
  };
}
export const PageLink = Node.create({
  name: "pageLink",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  draggable: false,

  addStorage() {
    return {
      onOpenPage: null,
      getPages: () => [],
    } satisfies PageLinkStorage;
  },

  addAttributes() {
    return {
      pageId: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-page-id"),
        renderHTML: (attributes) => {
          if (!attributes.pageId) return {};
          return { "data-page-id": attributes.pageId };
        },
      },
      title: {
        default: "",
        parseHTML: (element) =>
          element.getAttribute("data-title") || element.textContent || "",
        renderHTML: (attributes) => {
          if (!attributes.title) return {};
          return { "data-title": attributes.title };
        },
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-page-id]" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, {
        class: "kb-page-link",
        "data-page-id": node.attrs.pageId,
      }),
      node.attrs.title || "页面",
    ];
  },

  addCommands() {
    return {
      insertPageLink:
        (attrs) =>
        ({ chain }) =>
          chain()
            .focus()
            .insertContent({
              type: this.name,
              attrs: {
                pageId: attrs.pageId,
                title: attrs.title,
              },
            })
            .insertContent(" ")
            .run(),
    };
  },

  addNodeView() {
    return createPageLinkNodeView();
  },
});

export const pageLinkSuggestKey = new PluginKey("kbPageLinkSuggest");

/** Match wiki-style `[[query`. */
export function findWikiLinkMatch(config: {
  $position: ResolvedPos;
}): { range: { from: number; to: number }; query: string; text: string } | null {
  const { $position } = config;
  const before = $position.nodeBefore;
  if (before?.isText && before.text) {
    const text = before.text;
    const match = text.match(/\[\[([^\n\[]*)$/);
    if (match && match.index !== undefined) {
      const from = $position.pos - text.length + match.index;
      const to = $position.pos;
      if (from < to) {
        return {
          range: { from, to },
          query: match[1] ?? "",
          text: match[0],
        };
      }
    }
  }

  const textBefore = $position.parent.textBetween(
    0,
    $position.parentOffset,
    undefined,
    "\ufffc",
  );
  const match = textBefore.match(/\[\[([^\n\[]*)$/);
  if (!match) return null;
  return {
    range: { from: $position.pos - match[0].length, to: $position.pos },
    query: match[1] ?? "",
    text: match[0],
  };
}

function isUsableRect(rect: DOMRect | null | undefined): rect is DOMRect {
  if (!rect) return false;
  // tippy/popper treat (0,0,0,0) as viewport top-left — never use it.
  return !(rect.top === 0 && rect.left === 0 && rect.width === 0 && rect.height === 0);
}

function measureSuggestionRect(
  props: SuggestionProps<PageLinkCandidate>,
): DOMRect | null {
  const fromDeco = props.clientRect?.() ?? null;
  if (isUsableRect(fromDeco)) return fromDeco;
  try {
    const c = props.editor.view.coordsAtPos(props.range.to);
    const next = new DOMRect(c.left, c.top, 0, Math.max(0, c.bottom - c.top));
    return isUsableRect(next) ? next : null;
  } catch {
    return null;
  }
}

/** Strip tippy default dark chrome — menu owns all visuals. */
function clearTippyChrome(instance: TippyInstance) {
  const box = instance.popper.querySelector(".tippy-box");
  if (box instanceof HTMLElement) {
    box.style.background = "transparent";
    box.style.color = "inherit";
    box.style.border = "0";
    box.style.borderRadius = "0";
    box.style.boxShadow = "none";
    box.style.padding = "0";
  }
  const content = instance.popper.querySelector(".tippy-content");
  if (content instanceof HTMLElement) {
    content.style.padding = "0";
    content.style.background = "transparent";
  }
  const arrow = instance.popper.querySelector(".tippy-arrow");
  if (arrow instanceof HTMLElement) arrow.style.display = "none";
}

/**
 * `@tiptap/suggestion` + ReactRenderer + tippy — TipTap recommended popup pattern.
 */
export function createPageLinkSuggestion(): Extension {
  return Extension.create({
    name: "pageLinkSuggestion",

    addProseMirrorPlugins() {
      const editor = this.editor;
      return [
        Suggestion<PageLinkCandidate>({
          editor,
          pluginKey: pageLinkSuggestKey,
          char: "[[",
          allowSpaces: true,
          decorationClass: "kb-page-link-suggestion",
          decorationContent: "",
          findSuggestionMatch: findWikiLinkMatch,
          allowedPrefixes: null,
          allow: ({ editor: ed }) => ed.isEditable,
          items: ({ query }) => {
            const storage = editor.storage.pageLink as PageLinkStorage;
            return filterPageLinkCandidates(storage?.getPages?.() ?? [], query);
          },
          command: ({ editor: ed, range, props }) => {
            ed.chain()
              .focus()
              .deleteRange(range)
              .insertContent({
                type: "pageLink",
                attrs: { pageId: props.id, title: props.title },
              })
              .insertContent(" ")
              .run();
          },
          render: () => {
            let component: ReactRenderer<PageLinkListRef> | null = null;
            let popup: TippyInstance | null = null;
            /** Keep last good anchor so popper never falls back to (0,0). */
            let lastRect: DOMRect | null = null;

            const getReferenceClientRect: NonNullable<
              TippyProps["getReferenceClientRect"]
            > = () => {
              if (lastRect) return lastRect;
              return new DOMRect(-9999, -9999, 0, 0);
            };

            const syncRect = (props: SuggestionProps<PageLinkCandidate>) => {
              const next = measureSuggestionRect(props);
              if (next) lastRect = next;
            };

            const destroyPopup = () => {
              const current = popup;
              popup = null;
              const currentComponent = component;
              component = null;
              lastRect = null;

              if (current && !current.state.isDestroyed) {
                try {
                  current.destroy();
                } catch {
                  // tippy may already have a torn-down popper
                }
              }

              // Destroy after React event/render; ReactRenderer portal teardown
              // must not run inside the click that selected an item.
              if (currentComponent) {
                window.setTimeout(() => {
                  try {
                    currentComponent.destroy();
                  } catch {
                    // ignore
                  }
                }, 0);
              }
            };

            return {
              onStart: (props) => {
                destroyPopup();
                syncRect(props);

                component = new ReactRenderer(PageLinkList, {
                  props,
                  editor: props.editor,
                });

                // Virtual reference — avoid tippy('body') stacking.
                const virtualRef = document.createElement("span");
                popup = tippy(virtualRef, {
                  getReferenceClientRect,
                  appendTo: () => document.body,
                  content: component.element,
                  showOnCreate: true,
                  interactive: true,
                  trigger: "manual",
                  placement: "bottom-start",
                  offset: [0, 6],
                  zIndex: 9999,
                  maxWidth: "none",
                  animation: false,
                  moveTransition: "none",
                  popperOptions: {
                    strategy: "fixed",
                  },
                  onCreate: clearTippyChrome,
                  onShow: clearTippyChrome,
                });
              },

              onUpdate: (props) => {
                component?.updateProps(props);
                syncRect(props);
                popup?.popperInstance?.update();
              },

              onKeyDown: (props: SuggestionKeyDownProps) => {
                if (props.event.key === "Escape") {
                  popup?.hide();
                  return true;
                }
                return component?.ref?.onKeyDown(props) ?? false;
              },

              onExit: () => {
                destroyPopup();
              },
            };
          },
        }),
      ];
    },
  });
}

export function insertPageLinkAtCursor(editor: Editor, page: PageLinkCandidate) {
  editor.commands.insertPageLink({ pageId: page.id, title: page.title });
}

/** Insert `[[` so @tiptap/suggestion activates. */
export function triggerPageLinkSuggest(editor: Editor) {
  editor.chain().focus().run();
  const from = editor.state.selection.from;
  editor.view.dispatch(editor.state.tr.insertText("[[", from));
}

export function replaceWikiTriggerWithPageLink(
  editor: Editor,
  range: { from: number; to: number },
  page: PageLinkCandidate,
) {
  editor
    .chain()
    .focus()
    .deleteRange(range)
    .insertContent({
      type: "pageLink",
      attrs: { pageId: page.id, title: page.title },
    })
    .insertContent(" ")
    .run();
}

export function filterPageLinkCandidates(
  pages: PageLinkCandidate[],
  query: string,
  limit = 12,
): PageLinkCandidate[] {
  const q = query.trim().toLowerCase();
  const list = !q
    ? pages
    : pages.filter((p) => p.title.toLowerCase().includes(q));
  return list.slice(0, limit);
}
