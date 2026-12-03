import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Link from "@tiptap/extension-link";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Image from "@tiptap/extension-image";
import {
  PageLink,
  createPageLinkSuggestion,
} from "./page-link";
import {
  UserMention,
  createUserMentionSuggestion,
} from "./user-mention";
import { createSlashCommandsExtension } from "./slash-commands";
import { isSafeExternalHref } from "./safe-href";
import { KbCodeBlock } from "./code-highlight";
import { kbTableExtensions } from "./table";

/** TipTap Image with stable `fileId` for private-object refresh. */
export const KbImage = Image.extend({
  name: "image",
  addAttributes() {
    return {
      ...this.parent?.(),
      fileId: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-file-id"),
        renderHTML: (attributes) => {
          if (!attributes.fileId) return {};
          return { "data-file-id": attributes.fileId };
        },
      },
    };
  },
}).configure({
  inline: false,
  allowBase64: false,
});

export type CreateEditorExtensionsOptions = {
  placeholder?: string;
  /** When true, register pageLink node + `[[` suggestion plugin. */
  enablePageLinks?: boolean;
  /** When true, register userMention node + `@` suggestion plugin. */
  enableUserMentions?: boolean;
  /** When true, register `/` slash command menu (T-33). */
  enableSlashCommands?: boolean;
};

export function createEditorExtensions(
  placeholderOrOptions:
    | string
    | CreateEditorExtensionsOptions = "输入 / 打开命令，或直接开始写…",
) {
  const options: CreateEditorExtensionsOptions =
    typeof placeholderOrOptions === "string"
      ? { placeholder: placeholderOrOptions }
      : placeholderOrOptions;
  const placeholder = options.placeholder ?? "输入 / 打开命令，或直接开始写…";

  const extensions = [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      // Replaced by CodeBlockLowlight (T-36).
      codeBlock: false,
    }),
    KbCodeBlock,
    Placeholder.configure({ placeholder }),
    Link.configure({
      openOnClick: false,
      autolink: true,
      // Restrict to http(s) (+ relative); block javascript: / data: (T-130).
      protocols: ["http", "https"],
      isAllowedUri: (url) => isSafeExternalHref(url),
      shouldAutoLink: (url) => isSafeExternalHref(url),
    }),
    TaskList,
    TaskItem.configure({ nested: true }),
    KbImage,
    ...kbTableExtensions,
  ];

  if (options.enablePageLinks !== false) {
    extensions.push(PageLink, createPageLinkSuggestion());
  }

  if (options.enableUserMentions !== false) {
    extensions.push(UserMention, createUserMentionSuggestion());
  }

  if (options.enableSlashCommands !== false) {
    extensions.push(createSlashCommandsExtension());
  }

  return extensions;
}
