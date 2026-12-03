import { describe, expect, it } from "vitest";
import { mimeEssentials, mimeTypesMatch } from "./mime.js";

describe("mime helpers", () => {
  it("strips parameters and lowercases", () => {
    expect(mimeEssentials("Image/PNG; charset=utf-8")).toBe("image/png");
  });

  it("matches when actual omitted", () => {
    expect(mimeTypesMatch("image/png", undefined)).toBe(true);
    expect(mimeTypesMatch("image/png", "")).toBe(true);
  });

  it("detects mismatch", () => {
    expect(mimeTypesMatch("image/png", "image/jpeg")).toBe(false);
    expect(mimeTypesMatch("image/png", "image/png; charset=binary")).toBe(true);
  });
});
