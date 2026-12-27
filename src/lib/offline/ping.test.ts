import { afterEach, describe, expect, it, vi } from "vitest";

import { OFFLINE_PING_PATH, pingScalDive } from "./ping";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("pingScalDive", () => {
  it("asks the no-store probe endpoint and reports ok responses as reachable", async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);

    await expect(pingScalDive()).resolves.toBe(true);

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url).startsWith(`${OFFLINE_PING_PATH}?t=`)).toBe(true);
    expect(init?.cache).toBe("no-store");
  });

  it("treats an error status as unreachable", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("down", { status: 503 })));
    await expect(pingScalDive()).resolves.toBe(false);
  });

  it("treats a network failure as unreachable", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    await expect(pingScalDive()).resolves.toBe(false);
  });

  it("does not start a request when already aborted", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const controller = new AbortController();
    controller.abort();

    await expect(pingScalDive({ signal: controller.signal })).resolves.toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
