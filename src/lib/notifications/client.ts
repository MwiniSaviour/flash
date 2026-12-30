"use client";

const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

/**
 * Native push only works when Firebase is compiled into the Android app
 * (google-services.json plus @capacitor/push-notifications). Without that,
 * PushNotifications.register() throws on the native side and Capacitor
 * rethrows the exception on the UI thread, which kills the app on launch.
 * The flag stays off until that native setup exists.
 */
const nativePushEnabled = process.env.NEXT_PUBLIC_NATIVE_PUSH === "1";

function urlBase64ToUint8Array(value: string): Uint8Array {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const raw = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const decoded = atob(raw);
  return Uint8Array.from([...decoded].map((char) => char.charCodeAt(0)));
}

async function postToken(body: Record<string, unknown>): Promise<void> {
  await fetch("/api/notifications/tokens", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

export async function subscribeWebPush(prompt: boolean): Promise<boolean> {
  if (!publicKey || typeof window === "undefined") return false;
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) return false;
  let permission = Notification.permission;
  if (permission === "default" && prompt) permission = await Notification.requestPermission();
  if (permission !== "granted") return false;
  try {
    const registration = await navigator.serviceWorker.register("/sw.js");
    const existing = await registration.pushManager.getSubscription();
    const subscription =
      existing ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
      }));
    const json = subscription.toJSON();
    await postToken({
      token: subscription.endpoint,
      platform: "web",
      p256dh: json.keys?.p256dh,
      auth: json.keys?.auth,
    });
    return true;
  } catch (error) {
    console.error("[notifications] web push registration failed", error);
    return false;
  }
}

type NativePushPlatform = "android" | "ios";

interface NativePushPlugin {
  requestPermissions?: () => Promise<unknown>;
  register?: () => Promise<unknown>;
  addListener?: (
    event: string,
    callback: (data: { token?: string }) => void,
  ) => Promise<unknown> | void;
}

let nativeListenerAttached = false;

function nativePushTarget(): { plugin: NativePushPlugin; platform: NativePushPlatform } | null {
  if (!nativePushEnabled || typeof window === "undefined") return null;
  const capacitor = (window as unknown as {
    Capacitor?: {
      getPlatform?: () => string;
      isPluginAvailable?: (name: string) => boolean;
      Plugins?: Record<string, unknown>;
    };
  }).Capacitor;
  const plugin = capacitor?.Plugins?.PushNotifications as NativePushPlugin | undefined;
  if (!plugin || !capacitor?.getPlatform) return null;
  if (capacitor.isPluginAvailable && !capacitor.isPluginAvailable("PushNotifications")) return null;
  const platform = capacitor.getPlatform();
  if (platform !== "android" && platform !== "ios") return null;
  return { plugin, platform };
}

export function nativePushActive(): boolean {
  return nativePushTarget() !== null;
}

function permissionGranted(result: unknown): boolean {
  if (!result || typeof result !== "object" || !("receive" in result)) return true;
  return (result as { receive?: unknown }).receive === "granted";
}

export async function registerNativePush(): Promise<boolean> {
  const target = nativePushTarget();
  if (!target) return false;
  const { plugin, platform } = target;
  const requestPermissions = plugin.requestPermissions?.bind(plugin);
  const addListener = plugin.addListener?.bind(plugin);
  const register = plugin.register?.bind(plugin);
  if (!addListener || !register) return false;
  try {
    if (!permissionGranted(await requestPermissions?.())) return false;
    if (!nativeListenerAttached) {
      await addListener("registration", ({ token }) => {
        if (token) void postToken({ token, platform, appId: "flash" });
      });
      nativeListenerAttached = true;
    }
    await register();
    return true;
  } catch (error) {
    console.error("[notifications] native push registration failed", error);
    return false;
  }
}
