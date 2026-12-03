import { describe, expect, it } from "vitest";
import { randomToken, sha256, safeEqualHex } from "./crypto.js";

describe("crypto", () => {
  it("hashes tokens deterministically", () => {
    const token = "abc";
    expect(sha256(token)).toBe(sha256(token));
    expect(sha256(token)).not.toBe(sha256("abd"));
  });

  it("compares equal hashes safely", () => {
    const h = sha256("session-token");
    expect(safeEqualHex(h, h)).toBe(true);
    expect(safeEqualHex(h, sha256("other"))).toBe(false);
  });

  it("generates opaque tokens", () => {
    expect(randomToken()).not.toBe(randomToken());
    expect(randomToken(16).length).toBeGreaterThan(10);
  });
});
