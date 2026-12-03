import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CODE_LANGUAGE_OPTIONS,
  normalizeCodeLanguage,
} from "./code-languages.ts";

describe("normalizeCodeLanguage", () => {
  it("defaults empty to plaintext", () => {
    assert.equal(normalizeCodeLanguage(null), "plaintext");
    assert.equal(normalizeCodeLanguage(""), "plaintext");
    assert.equal(normalizeCodeLanguage("  "), "plaintext");
  });

  it("maps aliases", () => {
    assert.equal(normalizeCodeLanguage("js"), "javascript");
    assert.equal(normalizeCodeLanguage("TS"), "typescript");
    assert.equal(normalizeCodeLanguage("sh"), "bash");
    assert.equal(normalizeCodeLanguage("yml"), "yaml");
  });

  it("keeps whitelist ids", () => {
    for (const opt of CODE_LANGUAGE_OPTIONS) {
      assert.equal(normalizeCodeLanguage(opt.id), opt.id);
    }
  });

  it("falls back for unknown", () => {
    assert.equal(normalizeCodeLanguage("brainfuck"), "plaintext");
    assert.equal(normalizeCodeLanguage("cobol"), "plaintext");
  });
});
