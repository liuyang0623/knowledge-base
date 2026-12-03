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
import { ReactRenderer } from "@tiptap/react";
import Suggestion, {
  type SuggestionProps,
  type SuggestionKeyDownProps,
} from "@tiptap/suggestion";
import tippy, { type Instance as TippyInstance, type Props as TippyProps } from "tippy.js";
import { UserMentionList, type UserMentionListRef } from "./user-mention-list";

export type UserMentionCandidate = {
  id: string;
  label: string;
  /** Shown in the `@` picker; falls back to the label's initial (T-13). */
  avatarUrl?: string | null;
};

export type UserMentionStorage = {
  getMembers: () => UserMentionCandidate[];
};

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    userMention: {
      insertUserMention: (attrs: {
        userId: string;
        label: string;
      }) => ReturnType;
    };
  }
}

function createUserMentionNodeView(): NodeViewRenderer {
  return ({ node: initialNode }: NodeViewRendererProps) => {
    let current = initialNode;
    const dom = document.createElement("span");
    dom.className = "kb-user-mention";
    dom.setAttribute("data-user-id", String(current.attrs.userId ?? ""));
    if (current.attrs.label) {
      dom.setAttribute("data-label", String(current.attrs.label));
    }

    const chip = document.createElement("span");
    chip.className = "kb-user-mention__chip";
    chip.contentEditable = "false";
    chip.textContent = `@${(current.attrs.label as string) || "用户"}`;

    dom.appendChild(chip);

    return {
      dom,
      selectNode: () => {
        dom.classList.add("is-selected");
      },
      deselectNode: () => {
        dom.classList.remove("is-selected");
      },
      update: (updated: ProseMirrorNode) => {
        if (updated.type.name !== "userMention") return false;
        current = updated;
        const label = (updated.attrs.label as string) || "用户";
        const userId = String(updated.attrs.userId ?? "");
        chip.textContent = `@${label}`;
        dom.setAttribute("data-user-id", userId);
        if (updated.attrs.label) {
          dom.setAttribute("data-label", String(updated.attrs.label));
        } else {
          dom.removeAttribute("data-label");
        }
        return true;
      },
    };
  };
}

export const UserMention = Node.create({
  name: "userMention",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  draggable: false,

  addStorage() {
    return {
      getMembers: () => [],
    } satisfies UserMentionStorage;
  },

  addAttributes() {
    return {
      userId: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-user-id"),
        renderHTML: (attributes) => {
          if (!attributes.userId) return {};
          return { "data-user-id": attributes.userId };
        },
      },
      label: {
        default: "",
        parseHTML: (element) =>
          element.getAttribute("data-label") ||
          element.textContent?.replace(/^@/, "") ||
          "",
        renderHTML: (attributes) => {
          if (!attributes.label) return {};
          return { "data-label": attributes.label };
        },
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-user-id]" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      "span",
      mergeAttributes(HTMLAttributes, {
        class: "kb-user-mention",
        "data-user-id": node.attrs.userId,
      }),
      `@${node.attrs.label || "用户"}`,
    ];
  },

  addCommands() {
    return {
      insertUserMention:
        (attrs) =>
        ({ chain }) =>
          chain()
            .focus()
            .insertContent({
              type: this.name,
              attrs: {
                userId: attrs.userId,
                label: attrs.label,
              },
            })
            .insertContent(" ")
            .run(),
    };
  },

  addNodeView() {
    return createUserMentionNodeView();
  },
});

export const userMentionSuggestKey = new PluginKey("kbUserMentionSuggest");

function isUsableRect(rect: DOMRect | null | undefined): rect is DOMRect {
  if (!rect) return false;
  return !(rect.top === 0 && rect.left === 0 && rect.width === 0 && rect.height === 0);
}

function measureSuggestionRect(
  props: SuggestionProps<UserMentionCandidate>,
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

export function createUserMentionSuggestion(): Extension {
  return Extension.create({
    name: "userMentionSuggestion",

    addProseMirrorPlugins() {
      const editor = this.editor;
      return [
        Suggestion<UserMentionCandidate>({
          editor,
          pluginKey: userMentionSuggestKey,
          char: "@",
          allowSpaces: false,
          decorationClass: "kb-user-mention-suggestion",
          decorationContent: "",
          allowedPrefixes: null,
          allow: ({ editor: ed }) => ed.isEditable,
          items: ({ query }) => {
            const storage = editor.storage.userMention as UserMentionStorage;
            return filterUserMentionCandidates(
              storage?.getMembers?.() ?? [],
              query,
            );
          },
          command: ({ editor: ed, range, props }) => {
            ed.chain()
              .focus()
              .deleteRange(range)
              .insertContent({
                type: "userMention",
                attrs: { userId: props.id, label: props.label },
              })
              .insertContent(" ")
              .run();
          },
          render: () => {
            let component: ReactRenderer<UserMentionListRef> | null = null;
            let popup: TippyInstance | null = null;
            let lastRect: DOMRect | null = null;

            const getReferenceClientRect: NonNullable<
              TippyProps["getReferenceClientRect"]
            > = () => {
              if (lastRect) return lastRect;
              return new DOMRect(-9999, -9999, 0, 0);
            };

            const syncRect = (props: SuggestionProps<UserMentionCandidate>) => {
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

                component = new ReactRenderer(UserMentionList, {
                  props,
                  editor: props.editor,
                });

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

export function insertUserMentionAtCursor(
  editor: Editor,
  member: UserMentionCandidate,
) {
  editor.commands.insertUserMention({
    userId: member.id,
    label: member.label,
  });
}

export function filterUserMentionCandidates(
  members: UserMentionCandidate[],
  query: string,
  limit = 12,
): UserMentionCandidate[] {
  const q = query.trim().toLowerCase();
  const list = !q
    ? members
    : members.filter((m) => m.label.toLowerCase().includes(q));
  return list.slice(0, limit);
}
