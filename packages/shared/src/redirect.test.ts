import { describe, expect, it } from "vitest";
import { safeRedirectPath } from "./redirect";

const ORIGIN = "http://localhost:3000";

describe("safeRedirectPath", () => {
  it("keeps same-site paths with query and hash", () => {
    expect(safeRedirectPath("/spaces/abc?page=1#c2", ORIGIN)).toBe(
      "/spaces/abc?page=1#c2",
    );
    expect(safeRedirectPath("/", ORIGIN)).toBe("/");
  });

  it("falls back to / when missing", () => {
    expect(safeRedirectPath(null, ORIGIN)).toBe("/");
    expect(safeRedirectPath(undefined, ORIGIN)).toBe("/");
    expect(safeRedirectPath("", ORIGIN)).toBe("/");
  });

  it.each([
    ["protocol-relative", "//evil.com/x"],
    ["backslash", "/\\evil.com"],
    ["double backslash", "\\\\evil.com"],
    ["tab", "/\t/evil.com"],
    ["newline", "/\n/evil.com"],
    ["absolute https", "https://evil.com"],
    ["absolute http same host other port", "http://localhost:4000/x"],
    ["javascript", "javascript:alert(1)"],
    ["data", "data:text/html,hi"],
  ])("rejects %s", (_label, raw) => {
    expect(safeRedirectPath(raw, ORIGIN)).toBe("/");
  });

  it("accepts an absolute URL on the same origin as a path", () => {
    expect(safeRedirectPath(`${ORIGIN}/settings/notifications`, ORIGIN)).toBe(
      "/settings/notifications",
    );
  });

  it("treats bare host-like text as a site-relative path", () => {
    expect(safeRedirectPath("evil.com", ORIGIN)).toBe("/evil.com");
  });
});
