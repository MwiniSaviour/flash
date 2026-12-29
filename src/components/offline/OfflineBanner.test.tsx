// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const ping = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/lib/offline/ping", () => ({
  OFFLINE_PROBE_INTERVAL_MS: 60000,
  pingScalDive: ping,
}));

import { OfflineBanner } from "./OfflineBanner";

beforeEach(() => {
  ping.mockReset();
  ping.mockResolvedValue(false);
});

afterEach(cleanup);

describe("OfflineBanner", () => {
  it("shows only the old-data label when offline", async () => {
    render(<OfflineBanner />);

    expect(await screen.findByText("Offline — showing old data")).toBeTruthy();
    expect(screen.queryByText(/saved data/i)).toBeNull();
    expect(screen.queryByText(/off the map/i)).toBeNull();
  });

  it("renders nothing while online", async () => {
    ping.mockResolvedValue(true);
    render(<OfflineBanner />);

    await waitFor(() => expect(ping).toHaveBeenCalled());
    expect(screen.queryByText(/Offline — showing/i)).toBeNull();
  });
});
