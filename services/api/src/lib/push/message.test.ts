import { describe, expect, it } from "vitest";
import { buildPushMessage, truncate } from "./message.js";

const SPACE = "11111111-1111-4111-8111-111111111111";
const PAGE = "22222222-2222-4222-8222-222222222222";

const base = {
  id: "33333333-3333-4333-8333-333333333333",
  title: "张三 在评论中提及了你",
  body: "请看一下这个方案",
  payload: { spaceId: SPACE, pageId: PAGE },
};

describe("truncate", () => {
  it("keeps short text and cuts long text with an ellipsis", () => {
    expect(truncate("  短  ", 10)).toBe("短");
    expect(truncate("一二三四五六", 4)).toBe("一二三…");
  });

  it("does not split emoji", () => {
    expect(truncate("😀😀😀😀", 3)).toBe("😀😀…");
  });
});

describe("buildPushMessage", () => {
  it("uses the notification title, page title + snippet, deep link and page tag", () => {
    const msg = buildPushMessage(base, "周报");
    expect(msg).toEqual({
      title: "张三 在评论中提及了你",
      body: "「周报」请看一下这个方案",
      href: `/spaces/${SPACE}?page=${PAGE}`,
      tag: `page:${PAGE}`,
    });
  });

  it("caps page title at 40 and snippet at 60 characters", () => {
    const msg = buildPushMessage({ ...base, body: "字".repeat(100) }, "标".repeat(50));
    const [, pageTitle, snippet] = /^「(.*)」(.*)$/.exec(msg.body)!;
    expect(Array.from(pageTitle!).length).toBe(40);
    expect(pageTitle!.endsWith("…")).toBe(true);
    expect(Array.from(snippet!).length).toBe(60);
    expect(snippet!.endsWith("…")).toBe(true);
  });

  it("falls back when page and body are missing", () => {
    const msg = buildPushMessage({ ...base, body: null, payload: {} }, null);
    expect(msg.body).toBe("你有一条新通知");
    expect(msg.href).toBe("/");
    expect(msg.tag).toBe(`notification:${base.id}`);
  });
});
