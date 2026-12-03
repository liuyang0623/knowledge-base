import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { normalizeCodeLanguage } from "./code-languages.ts";
import {
  MARKDOWN_SHORTCUTS,
  codeFenceBacktickRegex,
  matchCodeFenceLanguage,
} from "./markdown-shortcuts.ts";

describe("MARKDOWN_SHORTCUTS inventory", () => {
  it("covers F-EDT-06 block kinds", () => {
    const kinds = new Set(MARKDOWN_SHORTCUTS.map((s) => s.kind));
    for (const k of [
      "heading",
      "bulletList",
      "orderedList",
      "taskItem",
      "blockquote",
      "horizontalRule",
      "codeBlock",
    ]) {
      assert.ok(kinds.has(k as (typeof MARKDOWN_SHORTCUTS)[number]["kind"]), k);
    }
  });
});

describe("code fence language match + normalize", () => {
  it("matches bare fence", () => {
    assert.equal(matchCodeFenceLanguage("``` "), null);
    assert.ok(codeFenceBacktickRegex.test("```\n"));
  });

  it("matches language and normalizes aliases", () => {
    assert.equal(matchCodeFenceLanguage("```js "), "js");
    assert.equal(normalizeCodeLanguage(matchCodeFenceLanguage("```js ")), "javascript");
    assert.equal(
      normalizeCodeLanguage(matchCodeFenceLanguage("```python ")),
      "python",
    );
  });

  it("unknown language falls back via normalize", () => {
    assert.equal(matchCodeFenceLanguage("```zzz "), "zzz");
    assert.equal(normalizeCodeLanguage("zzz"), "plaintext");
  });

  it("null language becomes plaintext", () => {
    assert.equal(normalizeCodeLanguage(matchCodeFenceLanguage("``` ")), "plaintext");
  });
});
