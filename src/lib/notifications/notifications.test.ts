import { describe, expect, it } from "vitest";

import {
  anySent,
  bookingUpdateCopy,
  completionCopy,
  fcmMessage,
  managerSaleCopy,
  notificationHref,
  orderUpdateCopy,
  paymentCopy,
  purchaseCopy,
  splitTokens,
  vendorOrderCopy,
  webPushPayload,
  type DeviceToken,
  type NotifyInput,
} from "./payload";

const input: NotifyInput = {
  userId: "usr-1",
  kind: "purchase_confirmed",
  title: "Order confirmed",
  body: "GHS 42.50 · FLS-1234-5678",
  refType: "order",
  refId: "ord-1",
  priority: "normal",
};

describe("notification copy", () => {
  it("maps each ref type to its screen", () => {
    expect(notificationHref("order", "ord-1")).toBe("/orders/ord-1");
    expect(notificationHref("ticket", "tkt-1")).toBe("/tickets/tkt-1");
    expect(notificationHref("ride", "ride-1")).toBe("/rides/ride-1");
    expect(notificationHref("parcel", "par-1")).toBe("/parcels/par-1");
    expect(notificationHref(null, null)).toBe("/profile/notifications");
  });

  it("builds real copy for each audience", () => {
    expect(purchaseCopy("order", "FLS-1", 42.5).title).toBe("Order confirmed");
    expect(vendorOrderCopy("Jollof Joint", 3, "12345678").body).toContain("3 items");
    expect(managerSaleCopy("Urban Vibes", "VIP", 2).title).toBe("New ticket sale");
    expect(paymentCopy(42.5, "FLS-1").title).toBe("Payment received");
    const done = completionCopy("order", "FLS-1");
    expect(done.title).toBe("Order completed");
    expect(done.email).toContain("Thank you for ordering with ScalDive");
  });

  it("builds lifecycle copy for order and booking updates", () => {
    expect(orderUpdateCopy("preparing", "FLS-1")?.title).toBe("Order accepted");
    expect(orderUpdateCopy("on the way", "FLS-1")?.title).toBe("Out for delivery");
    expect(orderUpdateCopy("delivered", "FLS-1")).toBeNull();
    expect(bookingUpdateCopy("ride", "accepted", "RD-1")?.title).toBe("Driver assigned");
    expect(bookingUpdateCopy("parcel", "accepted", "PC-1")?.title).toBe("Courier assigned");
    expect(bookingUpdateCopy("ride", "arriving", "RD-1")?.title).toBe("Driver arriving");
    expect(bookingUpdateCopy("ride", "failed", "RD-1")?.body).toContain("Contact support");
    expect(bookingUpdateCopy("parcel", "returned", "PC-1")?.title).toBe("Booking updated");
    expect(bookingUpdateCopy("ride", "weird", "RD-1")).toBeNull();
  });
});

describe("push payloads", () => {
  const tokens: DeviceToken[] = [
    { token: "web-1", platform: "web", p256dh: "p", auth: "a", userId: "usr-1", appId: "flash" },
    { token: "fcm-1", platform: "fcm", p256dh: "p", auth: "a", userId: "usr-1", appId: "flash" },
    { token: "fcm-2", platform: "android", userId: "usr-1", appId: "flash" },
    { token: "fcm-3", platform: "ios", userId: "usr-1", appId: "flash" },
  ];

  it("splits tokens by transport", () => {
    const { web, fcm, native } = splitTokens(tokens);
    expect(web).toHaveLength(1);
    expect(fcm.map((token) => token.token)).toEqual(["fcm-1"]);
    expect(native.map((token) => token.platform)).toEqual(["android", "ios"]);
  });

  it("builds a web payload with a destination", () => {
    expect(webPushPayload(input)).toEqual({
      title: "ScalDive | Order confirmed",
      body: "GHS 42.50 · FLS-1234-5678",
      url: "/orders/ord-1",
      kind: "purchase_confirmed",
      refType: "order",
      refId: "ord-1",
      speakText: null,
      voiceAlert: "false",
    });
  });

  it("builds an FCM v1 message with data and priority", () => {
    const message = fcmMessage("fcm-1", input);
    expect(message.token).toBe("fcm-1");
    expect(message.android.priority).toBe("NORMAL");
    expect(message.data.url).toBe("/orders/ord-1");
    expect(message.notification.title).toBe("ScalDive | Order confirmed");

    const webFcm = fcmMessage("fcm-1", input, "fcm");
    expect(webFcm.notification.title).toBe("ScalDive | Order confirmed");
  });

  it("sends data-only FCM to native devices", () => {
    const urgent: NotifyInput = {
      ...input,
      priority: "high",
      speakText: "New order received",
    };
    const android = fcmMessage("fcm-2", urgent, "android");
    expect("notification" in android).toBe(false);
    expect(android.android.priority).toBe("HIGH");
    expect(android.data.title).toBe("ScalDive | Order confirmed");
    expect(android.data.body).toBe(input.body);
    expect(android.data.priority).toBe("high");
    expect(android.data.voiceAlert).toBe("true");
    expect(android.data.speakText).toBe("New order received");
    expect(android.data.url).toBe("/orders/ord-1");

    const ios = fcmMessage("fcm-3", input, "ios");
    expect("notification" in ios).toBe(false);
    expect(ios.android.priority).toBe("NORMAL");
    expect(ios.data.voiceAlert).toBe("false");
    expect(ios.data.speakText).toBe("");
  });

  it("treats any sent channel as sent", () => {
    expect(anySent(["skipped", "sent"])).toBe("sent");
    expect(anySent(["skipped", "skipped"])).toBe("skipped");
    expect(anySent(["failed", "failed"])).toBe("failed");
  });
});
