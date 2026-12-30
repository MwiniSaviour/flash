import { notificationHref } from "./copy";
import type { DeviceToken, NotifyInput } from "./types";

export * from "./copy";
export type { DeviceToken, NotifyInput } from "./types";

// Native and web push titles carry the product name so customers and drivers
// know which app the alert is from.
const SCALDIVE_PREFIX = "ScalDive | ";

export function pushTitle(title: string): string {
  return title.startsWith(SCALDIVE_PREFIX) ? title : `${SCALDIVE_PREFIX}${title}`;
}

export type FcmPushPlatform = "fcm" | "android" | "ios";

export function splitTokens(tokens: DeviceToken[]) {
  return {
    web: tokens.filter((token) => token.platform === "web"),
    fcm: tokens.filter((token) => token.platform === "fcm"),
    native: tokens.filter(
      (token): token is DeviceToken & { platform: "android" | "ios" } =>
        token.platform === "android" || token.platform === "ios",
    ),
  };
}

export function webPushPayload(input: NotifyInput) {
  return {
    title: pushTitle(input.title),
    body: input.body,
    url: notificationHref(input.refType, input.refId),
    kind: input.kind,
    refType: input.refType ?? null,
    refId: input.refId ?? null,
    speakText: input.speakText ?? null,
    voiceAlert: input.priority === "high" ? "true" : "false",
  };
}

export type FcmNotificationMessage = {
  token: string;
  notification: { title: string; body: string };
  data: Record<string, string>;
  android: { priority: string };
};

export type FcmDataMessage = {
  token: string;
  data: Record<string, string>;
  android: { priority: string };
};

/**
 * Build an FCM HTTP v1 message.
 *
 * Browser (Firebase JS SDK) tokens keep the `notification` key so the service
 * worker can display it in the background. Native Android/iOS tokens get a
 * data-only message: no `notification` key, so the app's messaging service
 * always owns presentation, vibration and spoken alerts.
 */
export function fcmMessage(token: string, input: NotifyInput): FcmNotificationMessage;
export function fcmMessage(
  token: string,
  input: NotifyInput,
  platform: "fcm",
): FcmNotificationMessage;
export function fcmMessage(
  token: string,
  input: NotifyInput,
  platform: FcmPushPlatform,
): FcmNotificationMessage | FcmDataMessage;
export function fcmMessage(
  token: string,
  input: NotifyInput,
  platform: FcmPushPlatform = "fcm",
): FcmNotificationMessage | FcmDataMessage {
  const priority = input.priority === "high" ? "HIGH" : "NORMAL";
  const data: Record<string, string> = {
    kind: input.kind,
    refType: input.refType ?? "",
    refId: input.refId ?? "",
    speakText: input.speakText ?? "",
    voiceAlert: input.priority === "high" ? "true" : "false",
    url: notificationHref(input.refType, input.refId),
  };

  if (platform === "android" || platform === "ios") {
    return {
      token,
      data: {
        ...data,
        title: pushTitle(input.title),
        body: input.body,
        priority: input.priority === "high" ? "high" : "normal",
      },
      android: { priority },
    };
  }

  return {
    token,
    notification: { title: pushTitle(input.title), body: input.body },
    data,
    android: { priority },
  };
}

export function anySent(statuses: ("skipped" | "sent" | "failed")[]) {
  if (statuses.includes("sent")) return "sent" as const;
  if (statuses.includes("failed")) return "failed" as const;
  return "skipped" as const;
}
