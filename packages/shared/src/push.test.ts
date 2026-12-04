import { describe, expect, it } from "vitest";
import {
  isAllowedPushEndpoint,
  isPushNotificationType,
  registerPushDeviceSchema,
} from "./schemas/push";
import { notificationDeepLink } from "./schemas/notification";

const SPACE = "11111111-1111-4111-8111-111111111111";
const PAGE = "22222222-2222-4222-8222-222222222222";

describe("isAllowedPushEndpoint", () => {
  it.each([
    "https://fcm.googleapis.com/fcm/send/abc",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://web.push.apple.com/QAbc",
    "https://wns2-par02p.notify.windows.com/w/?token=abc",
  ])("allows %s", (url) => {
    expect(isAllowedPushEndpoint(url)).toBe(true);
  });

  it.each([
    "http://fcm.googleapis.com/fcm/send/abc",
    "https://10.0.0.1/push",
    "https://localhost/push",
    "https://evil.example/fcm.googleapis.com",
    "https://fcm.googleapis.com.evil.example/x",
    "https://notify.windows.com.evil.example/x",
    "https://user:pw@fcm.googleapis.com/x",
    "https://fcm.googleapis.com:8443/x",
    "not a url",
  ])("rejects %s", (url) => {
    expect(isAllowedPushEndpoint(url)).toBe(false);
  });
});

describe("registerPushDeviceSchema", () => {
  const valid = {
    platform: "web",
    provider: "webpush",
    token: "https://fcm.googleapis.com/fcm/send/abc",
    keys: { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQ", auth: "tBHItJI5svbpez7KI4CCXg" },
  };

  it("accepts a valid subscription", () => {
    expect(registerPushDeviceSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects bad keys and extra fields", () => {
    expect(
      registerPushDeviceSchema.safeParse({ ...valid, keys: { p256dh: "not base64!", auth: "x" } })
        .success,
    ).toBe(false);
    expect(registerPushDeviceSchema.safeParse({ ...valid, userId: SPACE }).success).toBe(false);
  });
});

describe("isPushNotificationType", () => {
  it("only mention and comment_reply", () => {
    expect(isPushNotificationType("mention")).toBe(true);
    expect(isPushNotificationType("comment_reply")).toBe(true);
    expect(isPushNotificationType("page_commented")).toBe(false);
    expect(isPushNotificationType("system")).toBe(false);
  });
});

describe("notificationDeepLink", () => {
  it("prefers a site-relative href", () => {
    expect(notificationDeepLink({ href: "/spaces/x?page=y" })).toBe("/spaces/x?page=y");
  });

  it("ignores protocol-relative href", () => {
    expect(notificationDeepLink({ href: "//evil.example", spaceId: SPACE })).toBe(
      `/spaces/${SPACE}`,
    );
  });

  it("builds from space and page ids", () => {
    expect(notificationDeepLink({ spaceId: SPACE, pageId: PAGE })).toBe(
      `/spaces/${SPACE}?page=${PAGE}`,
    );
    expect(notificationDeepLink({})).toBeNull();
  });
});
