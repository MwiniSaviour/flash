// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const client = vi.hoisted(() => ({
  nativePushActive: vi.fn(() => false),
  registerNativePush: vi.fn(async () => true),
  subscribeWebPush: vi.fn(async () => true),
}));
const firebase = vi.hoisted(() => ({
  registerFirebasePush: vi.fn(async () => true),
}));

vi.mock("@/lib/notifications/client", () => client);
vi.mock("@/lib/notifications/firebase", () => firebase);

import { EnablePushButton } from "./EnablePushButton";

beforeEach(() => {
  client.nativePushActive.mockReset();
  client.nativePushActive.mockReturnValue(false);
  client.registerNativePush.mockReset();
  client.registerNativePush.mockResolvedValue(true);
  client.subscribeWebPush.mockReset();
  client.subscribeWebPush.mockResolvedValue(true);
  firebase.registerFirebasePush.mockReset();
  firebase.registerFirebasePush.mockResolvedValue(true);
});

afterEach(cleanup);

describe("EnablePushButton", () => {
  it("registers the native token and shows device copy in the Android shell", async () => {
    client.nativePushActive.mockReturnValue(true);
    render(<EnablePushButton />);

    fireEvent.click(screen.getByRole("button", { name: "Turn on alerts" }));

    await screen.findByRole("button", { name: "Alerts on" });
    expect(client.registerNativePush).toHaveBeenCalledTimes(1);
    expect(client.subscribeWebPush).not.toHaveBeenCalled();
    expect(firebase.registerFirebasePush).not.toHaveBeenCalled();
  });

  it("registers browser push on the web and recovers from a failed attempt", async () => {
    client.subscribeWebPush.mockResolvedValueOnce(false);
    firebase.registerFirebasePush.mockResolvedValueOnce(false);
    render(<EnablePushButton />);

    fireEvent.click(screen.getByRole("button", { name: "Turn on alerts" }));
    const retry = await screen.findByRole("button", { name: "Try again" });

    fireEvent.click(retry);
    await screen.findByRole("button", { name: "Alerts on" });
    expect(client.subscribeWebPush).toHaveBeenCalledWith(true);
    expect(firebase.registerFirebasePush).toHaveBeenCalledTimes(2);
  });
});
