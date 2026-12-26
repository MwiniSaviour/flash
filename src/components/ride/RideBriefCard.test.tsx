// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  open: vi.fn(),
}));

vi.mock("@/lib/booking", () => ({
  useBooking: () => ({ open: mocks.open }),
}));

import { rideQuote } from "@/lib/flash/data/rides";

import { RideBriefCard } from "./RideBriefCard";

afterEach(() => {
  cleanup();
  mocks.open.mockReset();
});

describe("RideBriefCard", () => {
  it("does not suggest a default journey and opens the sheet without a drop-off", () => {
    render(<RideBriefCard quote={rideQuote} />);

    expect(screen.getByText("Pick-up and drop-off near you")).toBeTruthy();
    expect(screen.getByText("Keke · Taxi · Minibus · Bus")).toBeTruthy();
    expect(document.body.textContent).not.toContain("Labadi");

    fireEvent.click(screen.getByRole("button", { name: /Book a ride/i }));

    expect(mocks.open).toHaveBeenCalledWith({ kind: "ride" });
  });
});
