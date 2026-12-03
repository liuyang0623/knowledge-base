"use client";

import { Extension, type Editor, type Range } from "@tiptap/core";
import { PluginKey } from "@tiptap/pm/state";
import { ReactRenderer } from "@tiptap/react";
import Suggestion, {
  type SuggestionKeyDownProps,
  type SuggestionProps,
} from "@tiptap/suggestion";
import tippy, { type Instance as TippyInstance, type Props as TippyProps } from "tippy.js";
import { SlashCommandList, type SlashCommandListRef } from "./slash-command-list";
import { triggerPageLinkSuggest } from "./page-link";
import {
  filterSlashCommands,
  type SlashCommandId,
  type SlashCommandItem,
} from "./slash-commands-data";
import { insertDefaultTable } from "./table";

export type { SlashCommandId, SlashCommandItem };
export { filterSlashCommands };

export type SlashCommandStorage = {
  onInsertImage: (() => void) | null;
};

const slashSuggestKey = new PluginKey("kbSlashSuggestion");

function runSlashCommand(editor: Editor, range: Range, item: SlashCommandItem) {
  const chain = editor.chain().focus().deleteRange(range);

  switch (item.id) {
    case "heading1":
      chain.toggleHeading({ level: 1 }).run();
      return;
    case "heading2":
      chain.toggleHeading({ level: 2 }).run();
      return;
    case "heading3":
      chain.toggleHeading({ level: 3 }).run();
      return;
    case "bulletList":
      chain.toggleBulletList().run();
      return;
    case "orderedList":
      chain.toggleOrderedList().run();
      return;
    case "taskList":
      chain.toggleTaskList().run();
      return;
    case "codeBlock":
      chain.toggleCodeBlock().run();
      return;
    case "blockquote":
      chain.toggleBlockquote().run();
      return;
    case "horizontalRule":
      chain.setHorizontalRule().run();
      return;
    case "table":
      chain.run();
      insertDefaultTable(editor);
      return;
    case "pageLink":
      chain.run();
      triggerPageLinkSuggest(editor);
      return;
    case "image": {
      chain.run();
      const storage = editor.storage.slashCommands as SlashCommandStorage | undefined;
      storage?.onInsertImage?.();
      return;
    }
    default:
      chain.run();
  }
}

function isUsableRect(rect: DOMRect | null | undefined): rect is DOMRect {
  if (!rect) return false;
  return !(rect.top === 0 && rect.left === 0 && rect.width === 0 && rect.height === 0);
}

function measureSuggestionRect(
  props: SuggestionProps<SlashCommandItem>,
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

function parentAllowsSlash(editor: Editor): boolean {
  if (!editor.isEditable) return false;
  const { $from } = editor.state.selection;
  for (let d = $from.depth; d > 0; d -= 1) {
    const name = $from.node(d).type.name;
    if (name === "codeBlock") return false;
  }
  return true;
}

export function createSlashCommandsExtension(): Extension {
  return Extension.create({
    name: "slashCommands",

    addStorage() {
      return {
        onInsertImage: null,
      } satisfies SlashCommandStorage;
    },

    addProseMirrorPlugins() {
      const editor = this.editor;
      return [
        Suggestion<SlashCommandItem>({
          editor,
          pluginKey: slashSuggestKey,
          char: "/",
          allowSpaces: false,
          decorationClass: "kb-slash-suggestion",
          decorationContent: "",
          allowedPrefixes: null,
          allow: ({ editor: ed }) => parentAllowsSlash(ed),
          items: ({ query }) => filterSlashCommands(query) as SlashCommandItem[],
          command: ({ editor: ed, range, props }) => {
            runSlashCommand(ed, range, props);
          },
          render: () => {
            let component: ReactRenderer<SlashCommandListRef> | null = null;
            let popup: TippyInstance | null = null;
            let lastRect: DOMRect | null = null;

            const getReferenceClientRect: NonNullable<
              TippyProps["getReferenceClientRect"]
            > = () => {
              if (lastRect) return lastRect;
              return new DOMRect(-9999, -9999, 0, 0);
            };

            const syncRect = (props: SuggestionProps<SlashCommandItem>) => {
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
                  // ignore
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

                component = new ReactRenderer(SlashCommandList, {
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
