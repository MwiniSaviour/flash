// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/flash/ToastProvider";

import { StorefrontActions } from "./StorefrontActions";

const props = {
  name: "Auntie Muni's Kitchen",
  url: "https://scaldive.scalmint.com/food/auntie-munis-kitchen",
  posterHref: "/api/storefront/auntie-munis-kitchen/poster",
  fileName: "auntie-munis-kitchen-scaldive-flyer.png",
};

function renderActions() {
  return render(
    <ToastProvider>
      <StorefrontActions {...props} />
    </ToastProvider>,
  );
}

function setNavigatorValue(key: "share" | "clipboard", value: unknown) {
  Object.defineProperty(navigator, key, { value, configurable: true, writable: true });
}

let writeText: ReturnType<typeof vi.fn>;
let originalFetch: typeof fetch;

beforeEach(() => {
  writeText = vi.fn().mockResolvedValue(undefined);
  setNavigatorValue("share", undefined);
  setNavigatorValue("clipboard", { writeText });
  originalFetch = globalThis.fetch;
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  globalThis.fetch = originalFetch;
  Reflect.deleteProperty(navigator, "share");
  Reflect.deleteProperty(navigator, "clipboard");
});

describe("StorefrontActions", () => {
  it("shares through the system share sheet when the browser has one", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    setNavigatorValue("share", share);
    renderActions();

    fireEvent.click(screen.getByRole("button", { name: "Share storefront" }));

    await waitFor(() =>
      expect(share).toHaveBeenCalledWith({
        title: "Auntie Muni's Kitchen on ScalDive",
        text: "Order from Auntie Muni's Kitchen on ScalDive",
        url: props.url,
      }),
    );
    expect(writeText).not.toHaveBeenCalled();
  });

  it("does not copy the link when the share sheet is dismissed", async () => {
    const dismissed = Object.assign(new Error("cancelled"), { name: "AbortError" });
    const share = vi.fn().mockRejectedValue(
      Object.assign(new DOMException("cancelled", "AbortError"), { cause: dismissed }),
    );
    setNavigatorValue("share", share);
    renderActions();

    fireEvent.click(screen.getByRole("button", { name: "Share storefront" }));

    await waitFor(() => expect(share).toHaveBeenCalled());
    expect(writeText).not.toHaveBeenCalled();
  });

  it("falls back to copying the link when there is no share sheet", async () => {
    renderActions();

    fireEvent.click(screen.getByRole("button", { name: "Share storefront" }));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(props.url));
    expect(await screen.findByRole("button", { name: "Link copied" })).toBeTruthy();
  });

  it("asks the browser to print the poster", () => {
    const print = vi.fn();
    Object.defineProperty(window, "print", { value: print, configurable: true, writable: true });
    renderActions();

    fireEvent.click(screen.getByRole("button", { name: "Print poster" }));

    expect(print).toHaveBeenCalledTimes(1);
  });

  it("downloads the rendered flyer PNG as a file", async () => {
    const blob = new Blob(["png"], { type: "image/png" });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      blob: () => Promise.resolve(blob),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    const createObjectURL = vi.fn().mockReturnValue("blob:flyer");
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, "createObjectURL", {
      value: createObjectURL,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      value: revokeObjectURL,
      configurable: true,
      writable: true,
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function (this: HTMLAnchorElement) {
        expect(this.download).toBe(props.fileName);
        expect(this.href).toBe("blob:flyer");
        expect(this.isConnected).toBe(true);
      });
    renderActions();

    fireEvent.click(screen.getByRole("button", { name: "Download poster" }));

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Download poster" }).getAttribute("aria-busy")).toBe(
        "false",
      ),
    );
    expect(fetchMock).toHaveBeenCalledWith(props.posterHref);
    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(click).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("explains when the flyer download fails", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 500 });
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    renderActions();

    fireEvent.click(screen.getByRole("button", { name: "Download poster" }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Could not download the poster. Try again.",
    );
    expect(screen.getByRole("button", { name: "Download poster" }).getAttribute("aria-busy")).toBe(
      "false",
    );
  });
});
