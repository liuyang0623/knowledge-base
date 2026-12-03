import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isSafeExternalHref } from "./safe-href.ts";

describe("isSafeExternalHref", () => {
  it("allows http and https", () => {
    assert.equal(isSafeExternalHref("https://example.com/a"), true);
    assert.equal(isSafeExternalHref("http://example.com"), true);
  });

  it("allows relative refs", () => {
    assert.equal(isSafeExternalHref("/spaces/x"), true);
    assert.equal(isSafeExternalHref("#section"), true);
    assert.equal(isSafeExternalHref("?q=1"), true);
  });

  it("rejects javascript and data URLs", () => {
    assert.equal(isSafeExternalHref("javascript:alert(1)"), false);
    assert.equal(isSafeExternalHref("JAVASCRIPT:alert(1)"), false);
    assert.equal(isSafeExternalHref("data:text/html,<script>"), false);
    assert.equal(isSafeExternalHref("vbscript:msg"), false);
  });

  it("rejects empty and mailto (MVP http(s) only)", () => {
    assert.equal(isSafeExternalHref(""), false);
    assert.equal(isSafeExternalHref("   "), false);
    assert.equal(isSafeExternalHref(null), false);
    assert.equal(isSafeExternalHref("mailto:a@b.com"), false);
  });
});
