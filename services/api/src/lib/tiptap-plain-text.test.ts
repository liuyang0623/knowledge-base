import { describe, expect, it } from "vitest";
import {
  buildPageSearchText,
  escapeIlikePattern,
  plainTextFromTipTap,
} from "./tiptap-plain-text.js";

describe("plainTextFromTipTap", () => {
  it("returns empty for non-objects", () => {
    expect(plainTextFromTipTap(null)).toBe("");
    expect(plainTextFromTipTap("x")).toBe("");
    expect(plainTextFromTipTap(1)).toBe("");
  });

  it("joins text nodes", () => {
    const doc = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Hello" },
            { type: "text", text: " " },
            { type: "text", text: "世界" },
          ],
        },
      ],
    };
    expect(plainTextFromTipTap(doc)).toBe("Hello 世界");
  });

  it("uses pageLink attrs.title", () => {
    const doc = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "See " },
            {
              type: "pageLink",
              attrs: {
                pageId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
                title: "发版流程",
              },
            },
          ],
        },
      ],
    };
    expect(plainTextFromTipTap(doc)).toBe("See 发版流程");
  });

  it("skips image src", () => {
    const doc = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "before" }],
        },
        {
          type: "image",
          attrs: {
            src: "https://cdn.example.com/secret-token.png",
            alt: "diagram",
          },
        },
        {
          type: "paragraph",
          content: [{ type: "text", text: "after" }],
        },
      ],
    };
    const plain = plainTextFromTipTap(doc);
    expect(plain).toBe("before after");
    expect(plain).not.toContain("cdn.example.com");
    expect(plain).not.toContain("secret-token");
  });
});

describe("buildPageSearchText", () => {
  it("combines title and body", () => {
    expect(
      buildPageSearchText("规范", {
        type: "doc",
        content: [
          {
            type: "paragraph",
            content: [{ type: "text", text: "发版流程" }],
          },
        ],
      }),
    ).toBe("规范\n发版流程");
  });

  it("title only when body empty", () => {
    expect(buildPageSearchText("仅标题", {})).toBe("仅标题");
  });
});

describe("escapeIlikePattern", () => {
  it("escapes wildcards with # escape char", () => {
    expect(escapeIlikePattern("a%b_c#d")).toBe("a#%b#_c##d");
  });
});
