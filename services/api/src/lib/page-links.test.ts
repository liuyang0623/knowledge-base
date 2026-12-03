import { describe, expect, it } from "vitest";
import { extractPageLinkIds } from "./page-links.js";

describe("extractPageLinkIds", () => {
  it("returns empty for non-objects", () => {
    expect(extractPageLinkIds(null)).toEqual([]);
    expect(extractPageLinkIds("x")).toEqual([]);
    expect(extractPageLinkIds(1)).toEqual([]);
  });

  it("collects nested pageLink pageIds and dedupes", () => {
    const doc = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "pageLink",
              attrs: { pageId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", title: "A" },
            },
            { type: "text", text: " " },
            {
              type: "pageLink",
              attrs: { pageId: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", title: "B" },
            },
          ],
        },
        {
          type: "bulletList",
          content: [
            {
              type: "listItem",
              content: [
                {
                  type: "paragraph",
                  content: [
                    {
                      type: "pageLink",
                      attrs: {
                        pageId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
                        title: "A again",
                      },
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };

    expect(extractPageLinkIds(doc).sort()).toEqual(
      [
        "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      ].sort(),
    );
  });

  it("skips missing or non-string pageId", () => {
    const doc = {
      type: "doc",
      content: [
        { type: "pageLink", attrs: { title: "no id" } },
        { type: "pageLink", attrs: { pageId: 123 } },
        { type: "pageLink", attrs: { pageId: "" } },
        { type: "pageLink" },
        {
          type: "pageLink",
          attrs: { pageId: "cccccccc-cccc-4ccc-8ccc-cccccccccccc" },
        },
      ],
    };
    expect(extractPageLinkIds(doc)).toEqual([
      "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    ]);
  });
});
