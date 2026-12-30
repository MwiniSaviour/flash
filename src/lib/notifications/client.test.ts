// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type RegistrationListener = (data: { token?: string }) => void;

function installCapacitor(permission = "granted") {
  const listeners: RegistrationListener[] = [];
  const plugin = {
    requestPermissions: vi.fn(async () => ({ receive: permission })),
    register: vi.fn(async () => undefined),
    addListener: vi.fn(async (_event: string, callback: RegistrationListener) => {
      listeners.push(callback);
    }),
  };
  Object.defineProperty(window, "Capacitor", {
    configurable: true,
    value: {
      getPlatform: () => "android",
      isPluginAvailable: (name: string) => name === "PushNotifications",
      Plugins: { PushNotifications: plugin },
    },
  });
  return { listeners, plugin };
}

async function loadClient() {
  vi.resetModules();
  return import("./client");
}

beforeEach(() => {
  process.env.NEXT_PUBLIC_NATIVE_PUSH = "1";
  vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true })));
});

afterEach(() => {
  delete process.env.NEXT_PUBLIC_NATIVE_PUSH;
  Reflect.deleteProperty(window, "Capacitor");
  vi.unstubAllGlobals();
});

describe("native push client", () => {
  it("is inert when the native flag is off or the plugin is missing", async () => {
    delete process.env.NEXT_PUBLIC_NATIVE_PUSH;
    const off = await loadClient();
    expect(off.nativePushActive()).toBe(false);
    await expect(off.registerNativePush()).resolves.toBe(false);

    process.env.NEXT_PUBLIC_NATIVE_PUSH = "1";
    const missing = await loadClient();
    expect(missing.nativePushActive()).toBe(false);
  });

  it("attaches one registration listener and posts the native token once per event", async () => {
    const { listeners, plugin } = installCapacitor();
    const client = await loadClient();

    expect(client.nativePushActive()).toBe(true);
    await expect(client.registerNativePush()).resolves.toBe(true);
    await expect(client.registerNativePush()).resolves.toBe(true);

    expect(plugin.requestPermissions).toHaveBeenCalledTimes(2);
    expect(plugin.addListener).toHaveBeenCalledTimes(1);
    expect(plugin.register).toHaveBeenCalledTimes(2);
    expect(listeners).toHaveLength(1);

    listeners[0]({ token: "native-token" });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String((vi.mocked(fetch).mock.calls[0][1] as RequestInit).body))).toEqual({
      token: "native-token",
      platform: "android",
      appId: "flash",
    });
  });

  it("does not attach a listener or register when permission is denied", async () => {
    const { listeners, plugin } = installCapacitor("denied");
    const client = await loadClient();

    await expect(client.registerNativePush()).resolves.toBe(false);
    expect(plugin.addListener).not.toHaveBeenCalled();
    expect(plugin.register).not.toHaveBeenCalled();
    expect(listeners).toHaveLength(0);
    expect(fetch).not.toHaveBeenCalled();
  });
});
