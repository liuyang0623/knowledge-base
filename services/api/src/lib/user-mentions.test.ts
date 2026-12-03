import { describe, expect, it } from "vitest";
import { diffUserMentionIds, extractUserMentionIds } from "./user-mentions.js";

describe("extractUserMentionIds", () => {
  it("collects deduped userMention ids", () => {
    const doc = {
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            {
              type: "userMention",
              attrs: { userId: "u1", label: "A" },
            },
            { type: "text", text: " " },
            {
              type: "userMention",
              attrs: { userId: "u2", label: "B" },
            },
            {
              type: "userMention",
              attrs: { userId: "u1", label: "A" },
            },
          ],
        },
      ],
    };
    expect(extractUserMentionIds(doc).sort()).toEqual(["u1", "u2"]);
  });

  it("ignores missing ids", () => {
    expect(
      extractUserMentionIds({
        type: "userMention",
        attrs: { label: "x" },
      }),
    ).toEqual([]);
  });
});

describe("diffUserMentionIds", () => {
  it("returns only newly added ids", () => {
    const prev = {
      type: "doc",
      content: [
        {
          type: "userMention",
          attrs: { userId: "u1", label: "A" },
        },
      ],
    };
    const next = {
      type: "doc",
      content: [
        {
          type: "userMention",
          attrs: { userId: "u1", label: "A" },
        },
        {
          type: "userMention",
          attrs: { userId: "u2", label: "B" },
        },
      ],
    };
    expect(diffUserMentionIds(prev, next)).toEqual(["u2"]);
  });
});
