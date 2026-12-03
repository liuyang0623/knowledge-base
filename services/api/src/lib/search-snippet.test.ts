import { describe, expect, it } from "vitest";
import { buildSearchSnippet } from "./search-snippet.js";

const filler = (n: number) => "字".repeat(n);

describe("buildSearchSnippet", () => {
  it("returns null without body", () => {
    expect(buildSearchSnippet("只有标题", "标题")).toBeNull();
  });

  it("returns null for title-only hit", () => {
    expect(buildSearchSnippet("发版流程\n正文里没有", "发版")).toBeNull();
  });

  it("returns null for empty query", () => {
    expect(buildSearchSnippet("t\nbody", "  ")).toBeNull();
  });

  it("adds ellipses on both sides for a mid-body hit", () => {
    const text = `T\n${filler(100)}蓝绿部署${filler(200)}`;
    const s = buildSearchSnippet(text, "蓝绿部署")!;
    expect(s.startsWith("…")).toBe(true);
    expect(s.endsWith("…")).toBe(true);
    expect(s).toContain("蓝绿部署");
    expect(Array.from(s.replace(/…/g, "")).length).toBeLessThanOrEqual(120);
  });

  it("has no leading ellipsis when match is near the start", () => {
    const s = buildSearchSnippet(`T\n蓝绿部署${filler(200)}`, "蓝绿部署")!;
    expect(s.startsWith("蓝绿部署")).toBe(true);
    expect(s.endsWith("…")).toBe(true);
  });

  it("has no trailing ellipsis when match is near the end", () => {
    const s = buildSearchSnippet(`T\n${filler(200)}蓝绿部署`, "蓝绿部署")!;
    expect(s.startsWith("…")).toBe(true);
    expect(s.endsWith("蓝绿部署")).toBe(true);
  });

  it("returns whole short body without ellipses", () => {
    expect(buildSearchSnippet("T\n包含关键词蓝绿部署说明", "蓝绿")).toBe(
      "包含关键词蓝绿部署说明",
    );
  });

  it("matches case-insensitively and keeps original casing", () => {
    expect(buildSearchSnippet("T\nSay Hello World", "hello")).toBe("Say Hello World");
  });

  it("does not split emoji", () => {
    const text = `T\n${"😀".repeat(100)}key${"😀".repeat(100)}`;
    const s = buildSearchSnippet(text, "key")!;
    expect(s).toContain("key");
    expect(s).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/);
    expect(s).not.toMatch(/(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/);
  });
});
