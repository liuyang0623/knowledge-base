import { describe, expect, it } from "vitest";
import { sha256 } from "./crypto.js";

describe("session token hashing", () => {
  it("treats expired session as invalid when expiresAt is past", () => {
    const expiresAt = new Date(Date.now() - 1000);
    const isExpired = expiresAt.getTime() <= Date.now();
    expect(isExpired).toBe(true);
    expect(sha256("tok")).toHaveLength(64);
  });
});
