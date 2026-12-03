import { describe, expect, it } from "vitest";
import {
  isEmailNotificationType,
  shouldSendNotificationEmail,
} from "./notification-email.js";

describe("notification-email gates", () => {
  it("only mention and comment_reply are email types", () => {
    expect(isEmailNotificationType("mention")).toBe(true);
    expect(isEmailNotificationType("comment_reply")).toBe(true);
    expect(isEmailNotificationType("system")).toBe(false);
    expect(isEmailNotificationType("page_commented")).toBe(false);
  });

  it("requires verified email and preference", () => {
    expect(
      shouldSendNotificationEmail({
        type: "mention",
        emailVerifiedAt: new Date(),
        emailPref: true,
      }),
    ).toBe(true);

    expect(
      shouldSendNotificationEmail({
        type: "mention",
        emailVerifiedAt: null,
        emailPref: true,
      }),
    ).toBe(false);

    expect(
      shouldSendNotificationEmail({
        type: "mention",
        emailVerifiedAt: new Date(),
        emailPref: false,
      }),
    ).toBe(false);

    expect(
      shouldSendNotificationEmail({
        type: "system",
        emailVerifiedAt: new Date(),
        emailPref: true,
      }),
    ).toBe(false);
  });
});
