import { describe, expect, it } from "vitest";
import { createOAuthState, verifyOAuthState } from "./github-oauth.js";

describe("github oauth state", () => {
  it("signs and verifies state", () => {
    process.env.SESSION_SECRET = "test-secret-for-oauth-state";
    const state = createOAuthState();
    expect(verifyOAuthState(state)).toBe(true);
    expect(verifyOAuthState(state + "x")).toBe(false);
    expect(verifyOAuthState(undefined)).toBe(false);
  });
});
