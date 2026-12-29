// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  open: vi.fn(),
}));

vi.mock("@/lib/booking", () => ({
  useBooking: () => ({ open: mocks.open }),
}));
vi.mock("@/lib/flash/use-live-tracking", () => ({
  useLiveTracking: vi.fn(),
}));
vi.mock("@/components/booking/BookingActions", () => ({
  BookingActions: () => <div data-testid="booking-actions" />,
}));
vi.mock("@/components/track/TrackingChrome", () => ({
  DeliveryCard: () => <div data-testid="delivery-card" />,
  GreetingHeader: () => <div data-testid="greeting" />,
}));

import type { FlashUser } from "@/lib/flash/types";

import { RideScreen } from "./RideScreen";

const user: FlashUser = {
  id: "user-1",
  name: "Rider",
  email: "rider@example.com",
  avatarUrl: "",
  memberSince: "2026-01-01",
  notificationsEnabled: false,
};

afterEach(() => {
  cleanup();
  mocks.open.mockReset();
});

describe("RideScreen destination suggestions", () => {
  it("opens the booking sheet from the empty active-ride card", () => {
    render(<RideScreen activeRide={undefined} user={user} suggestedDestinations={[]} />);

    const cta = screen.getByRole("button", { name: /Book a ride/i });
    fireEvent.click(cta);

    expect(mocks.open).toHaveBeenCalledWith({ kind: "ride" });
  });

  it("hides destination shortcuts until a place has been booked more than three times", () => {
    render(<RideScreen activeRide={undefined} user={user} suggestedDestinations={[]} />);

    expect(screen.queryByText("Frequent destinations")).toBeNull();
    expect(screen.queryByText("Saved places")).toBeNull();
    expect(document.body.textContent).not.toContain("Labadi");
  });

  it("shows frequent destinations and seeds the drop-off only when one is tapped", () => {
    render(
      <RideScreen
        activeRide={undefined}
        user={user}
        suggestedDestinations={[
          {
            id: "ride-suggestion-1",
            label: "Labadi Beach",
            detail: "Labadi Beach, Accra",
          },
        ]}
      />,
    );

    expect(screen.getByText("Frequent destinations")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Labadi Beach/i }));

    expect(mocks.open).toHaveBeenCalledWith({
      kind: "ride",
      dropoff: "Labadi Beach, Accra",
    });
  });
});
