// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({
  user: null as { id: string } | null,
  loading: false,
}));
const client = vi.hoisted(() => ({
  nativePushActive: vi.fn(() => false),
  registerNativePush: vi.fn(async () => true),
  subscribeWebPush: vi.fn(async () => true),
}));
const firebase = vi.hoisted(() => ({
  registerFirebasePush: vi.fn(async () => true),
}));

vi.mock("@/lib/auth/session", () => ({
  useSession: () => session,
}));
vi.mock("@/lib/notifications/client", () => client);
vi.mock("@/lib/notifications/firebase", () => firebase);

import { PushRegistrationBridge } from "./PushRegistrationBridge";

beforeEach(() => {
  session.user = { id: "usr-1" };
  session.loading = false;
  client.nativePushActive.mockReset();
  client.nativePushActive.mockReturnValue(false);
  client.registerNativePush.mockReset();
  client.registerNativePush.mockResolvedValue(true);
  client.subscribeWebPush.mockReset();
  client.subscribeWebPush.mockResolvedValue(true);
  firebase.registerFirebasePush.mockReset();
  firebase.registerFirebasePush.mockResolvedValue(true);
  Object.defineProperty(window, "Notification", {
    configurable: true,
    value: { permission: "denied" },
  });
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe("PushRegistrationBridge", () => {
  it("waits for a signed-in customer before registering push", async () => {
    session.user = null;
    const { rerender } = render(<PushRegistrationBridge />);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });
    expect(client.subscribeWebPush).not.toHaveBeenCalled();
    expect(client.registerNativePush).not.toHaveBeenCalled();

    session.user = { id: "usr-1" };
    rerender(<PushRegistrationBridge />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1499);
    });
    expect(client.subscribeWebPush).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(client.subscribeWebPush).toHaveBeenCalledWith(false);
    expect(client.registerNativePush).not.toHaveBeenCalled();
  });

  it("registers only the native token when native push is active", async () => {
    client.nativePushActive.mockReturnValue(true);
    Object.defineProperty(window, "Notification", {
      configurable: true,
      value: { permission: "granted" },
    });

    render(<PushRegistrationBridge />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });

    expect(client.registerNativePush).toHaveBeenCalledTimes(1);
    expect(client.subscribeWebPush).not.toHaveBeenCalled();
    expect(firebase.registerFirebasePush).not.toHaveBeenCalled();
  });

  it("registers the browser and Firebase tokens on the web path", async () => {
    Object.defineProperty(window, "Notification", {
      configurable: true,
      value: { permission: "granted" },
    });

    render(<PushRegistrationBridge />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1500);
    });
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(client.subscribeWebPush).toHaveBeenCalledWith(false);
    expect(firebase.registerFirebasePush).toHaveBeenCalledTimes(1);
    expect(client.registerNativePush).not.toHaveBeenCalled();
  });
});
