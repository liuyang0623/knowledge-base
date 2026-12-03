import { describe, expect, it } from "vitest";
import { toPublicNotification } from "./notifications.js";
import type { Notification } from "@prisma/client";

function fakeRow(overrides: Partial<Notification> = {}): Notification {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    userId: "22222222-2222-4222-8222-222222222222",
    type: "mention",
    title: "Someone mentioned you",
    body: null,
    payload: { spaceId: "33333333-3333-4333-8333-333333333333", pageId: "44444444-4444-4444-8444-444444444444" },
    readAt: null,
    createdAt: new Date("2026-11-27T10:00:00.000Z"),
    ...overrides,
  };
}

describe("toPublicNotification", () => {
  it("maps ISO dates and keeps payload", () => {
    const pub = toPublicNotification(fakeRow());
    expect(pub.readAt).toBeNull();
    expect(pub.createdAt).toBe("2026-11-27T10:00:00.000Z");
    expect(pub.payload).toEqual({
      spaceId: "33333333-3333-4333-8333-333333333333",
      pageId: "44444444-4444-4444-8444-444444444444",
    });
    expect(pub.body).toBeNull();
  });

  it("serializes readAt when set", () => {
    const pub = toPublicNotification(
      fakeRow({ readAt: new Date("2026-11-27T12:00:00.000Z") }),
    );
    expect(pub.readAt).toBe("2026-11-27T12:00:00.000Z");
  });

  it("defaults non-object payload to {}", () => {
    const pub = toPublicNotification(
      fakeRow({ payload: "x" as unknown as Notification["payload"] }),
    );
    expect(pub.payload).toEqual({});
  });
});
