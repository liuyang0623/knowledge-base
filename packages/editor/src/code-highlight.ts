import { textblockTypeInputRule, type Editor } from "@tiptap/core";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { createLowlight } from "lowlight";
import bash from "highlight.js/lib/languages/bash";
import css from "highlight.js/lib/languages/css";
import go from "highlight.js/lib/languages/go";
import java from "highlight.js/lib/languages/java";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import markdown from "highlight.js/lib/languages/markdown";
import plaintext from "highlight.js/lib/languages/plaintext";
import python from "highlight.js/lib/languages/python";
import rust from "highlight.js/lib/languages/rust";
import sql from "highlight.js/lib/languages/sql";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import yaml from "highlight.js/lib/languages/yaml";

import { CodeBlockView } from "./code-block-view";
import { normalizeCodeLanguage } from "./code-languages";
import {
  codeFenceBacktickRegex,
  codeFenceTildeRegex,
} from "./markdown-shortcuts";

/** Shared lowlight instance with whitelist grammars only. */
export const kbLowlight = createLowlight();

kbLowlight.register({
  plaintext,
  javascript,
  typescript,
  json,
  bash,
  python,
  go,
  java,
  sql,
  html: xml,
  xml,
  css,
  yaml,
  markdown,
  rust,
});

kbLowlight.registerAlias({
  javascript: ["js", "jsx", "mjs", "cjs"],
  typescript: ["ts", "tsx"],
  bash: ["sh", "shell", "zsh"],
  python: ["py"],
  go: ["golang"],
  yaml: ["yml"],
  markdown: ["md"],
  html: ["htm"],
  plaintext: ["text", "plain", "txt"],
});

export const KbCodeBlock = CodeBlockLowlight.extend({
  addNodeView() {
    return ReactNodeViewRenderer(CodeBlockView);
  },

  /** Override TipTap fence rules so language is whitelist-normalized (T-32). */
  addInputRules() {
    return [
      textblockTypeInputRule({
        find: codeFenceBacktickRegex,
        type: this.type,
        getAttributes: (match) => ({
          language: normalizeCodeLanguage(match[1] ?? null),
        }),
      }),
      textblockTypeInputRule({
        find: codeFenceTildeRegex,
        type: this.type,
        getAttributes: (match) => ({
          language: normalizeCodeLanguage(match[1] ?? null),
        }),
      }),
    ];
  },
}).configure({
  lowlight: kbLowlight,
  defaultLanguage: "plaintext",
  languageClassPrefix: "language-",
});

/** Apply a whitelist language to the current code block. */
export function setCodeBlockLanguage(editor: Editor, language: string): boolean {
  const lang = normalizeCodeLanguage(language);
  if (editor.isActive("codeBlock")) {
    return editor
      .chain()
      .focus()
      .updateAttributes("codeBlock", { language: lang })
      .run();
  }
  return editor.chain().focus().setCodeBlock({ language: lang }).run();
}
