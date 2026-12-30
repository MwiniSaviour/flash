// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  searchPlaces: vi.fn(),
  quoteTrip: vi.fn(),
}));

vi.mock("@/components/auth/SignInGate", () => ({
  SignInGate: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/flash/ToastProvider", () => ({
  useToast: () => vi.fn(),
}));
vi.mock("@/lib/flash/actions", () => ({
  requestRide: vi.fn(),
  quoteTrip: mocks.quoteTrip,
}));
vi.mock("@/lib/payments/inline", () => ({
  payWithIntent: vi.fn(),
}));
vi.mock("@/lib/flash/places", () => ({
  searchPlaces: mocks.searchPlaces,
}));
vi.mock("@/components/flash/Sheet", () => ({
  Sheet: ({ children, footer }: { children: ReactNode; footer?: ReactNode }) => (
    <div>
      {children}
      <div data-testid="sheet-footer">{footer}</div>
    </div>
  ),
}));
vi.mock("@/components/flash/LocationFields", () => ({
  LocationFields: ({
    pickup,
    dropoff,
    savedPlaces,
    onPickupChange,
    onDropoffChange,
    onSavedPlace,
  }: {
    pickup: string;
    dropoff: string;
    savedPlaces?: Array<{ id: string; label: string; detail: string }>;
    onPickupChange: (value: string, point?: { lat: number; lng: number }) => void;
    onDropoffChange: (value: string, point?: { lat: number; lng: number }) => void;
    onSavedPlace?: (place: { id: string; label: string; detail: string }) => void;
  }) => (
    <div
      data-testid="location-fields"
      data-pickup={pickup}
      data-dropoff={dropoff}
      data-suggestions={(savedPlaces ?? []).map((place) => place.label).join(",")}
    >
      <button
        type="button"
        onClick={() => {
          onPickupChange("Oxford Street", { lat: 10.0623, lng: -2.5054 });
          onDropoffChange("Labadi Beach", { lat: 10.1523, lng: -2.5054 });
        }}
      >
        Use demo route
      </button>
      <button
        type="button"
        onClick={() => {
          onPickupChange("Oxford Street", { lat: 10.0623, lng: -2.5054 });
          const place = savedPlaces?.[0];
          if (place) onSavedPlace?.(place);
        }}
      >
        Use saved destination
      </button>
    </div>
  ),
}));
vi.mock("@/components/flash/LiveMap", () => ({
  LiveMap: () => null,
}));
vi.mock("@/components/flash/PaymentMethods", () => ({
  PaymentMethods: () => null,
  PaymentNote: () => null,
}));
vi.mock("@/components/flash/SchedulePicker", () => ({
  SchedulePicker: () => null,
  scheduleInstant: () => undefined,
  scheduleLabel: () => "Now",
}));

import { rideQuote } from "@/lib/flash/data/rides";
import { demoTransportRates } from "@/lib/flash/pricing";

import { RideBooking } from "./RideBooking";

beforeEach(() => {
  mocks.quoteTrip.mockResolvedValue({
    ok: true,
    data: { distanceKm: 10, durationMinutes: 14 },
  });
});

afterEach(() => {
  cleanup();
  mocks.searchPlaces.mockReset();
  mocks.quoteTrip.mockReset();
});

function renderBooking(
  suggestedDestinations: Array<{ id: string; label: string; detail: string }> = [],
) {
  return render(
    <RideBooking
      quote={rideQuote}
      suggestedDestinations={suggestedDestinations}
      rates={demoTransportRates}
      onClose={() => {}}
    />,
  );
}

function classButton(name: string) {
  return screen.getByRole("button", { name: new RegExp(`\\b${name}.*Up to \\d+`, "i") });
}

describe("RideBooking vehicle choices", () => {
  it("opens with an empty drop-off even when frequent destinations exist", () => {
    renderBooking([
      { id: "ride-suggestion-1", label: "Labadi Beach", detail: "Labadi Beach, Accra" },
    ]);

    const fields = screen.getByTestId("location-fields");
    expect(fields.dataset.pickup).toBe("");
    expect(fields.dataset.dropoff).toBe("");
    expect(fields.dataset.suggestions).toBe("Labadi Beach");
  });

  it("resolves a saved destination to coordinates before quoting", async () => {
    mocks.searchPlaces.mockResolvedValue([
      {
        id: "place-1",
        label: "Labadi Beach",
        detail: "Labadi Beach, Accra",
        lat: 5.5504,
        lng: -0.1782,
      },
    ]);
    renderBooking([
      { id: "ride-suggestion-1", label: "Labadi Beach", detail: "Labadi Beach, Accra" },
    ]);

    fireEvent.click(screen.getByRole("button", { name: "Use saved destination" }));

    expect(mocks.searchPlaces).toHaveBeenCalledWith("Labadi Beach, Accra", expect.any(AbortSignal));
    expect(screen.getByRole("status").textContent).toContain("Finding that saved destination");
    await waitFor(() => {
      expect(within(screen.getByTestId("sheet-footer")).getByText(/Request Keke/)).toBeTruthy();
    });
    expect(screen.getByTestId("location-fields").dataset.dropoff).toBe("Labadi Beach, Accra");
  });

  it("opens on Keke and shows a photo for every ride class", () => {
    renderBooking();

    expect(classButton("Keke").getAttribute("aria-pressed")).toBe("true");
    expect(classButton("Taxi").getAttribute("aria-pressed")).toBe("false");
    expect(classButton("Minibus").getAttribute("aria-pressed")).toBe("false");
    expect(classButton("Bus").getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByText("Default")).toBeTruthy();

    const sources = screen.getAllByRole("img").map((image) => image.getAttribute("src"));
    expect(sources).toEqual(
      expect.arrayContaining([
        "/assets/images/ride-keke.jpg",
        "/assets/images/ride-taxi.jpg",
        "/assets/images/ride-minibus.jpg",
        "/assets/images/ride-bus.jpg",
      ]),
    );
  });

  it("lets a large party type its size and moves to the cheapest class that fits", () => {
    renderBooking();

    const input = screen.getByLabelText("Number of passengers") as HTMLInputElement;
    expect(input.max).toBe("60");

    fireEvent.change(input, { target: { value: "7" } });
    expect(classButton("Minibus").getAttribute("aria-pressed")).toBe("true");

    fireEvent.change(input, { target: { value: "31" } });
    expect(classButton("Bus").getAttribute("aria-pressed")).toBe("true");
    expect(classButton("Minibus").hasAttribute("disabled")).toBe(true);
  });

  it("charges the fare for every passenger and updates the total", async () => {
    renderBooking();
    fireEvent.click(screen.getByRole("button", { name: "Use demo route" }));

    await waitFor(() => {
      expect(within(classButton("Keke")).getByText("GHC10")).toBeTruthy();
    });

    const input = screen.getByLabelText("Number of passengers") as HTMLInputElement;
    fireEvent.change(input, { target: { value: "20" } });

    expect(classButton("Minibus").getAttribute("aria-pressed")).toBe("true");
    expect(within(classButton("Minibus")).getByText("GHC340")).toBeTruthy();

    const footer = screen.getByTestId("sheet-footer");
    expect(within(footer).getByText(/20 passengers/)).toBeTruthy();
    expect(within(footer).getByText("GHC340")).toBeTruthy();
  });

  it("uses the server-resolved distance for the fare instead of the selected point", async () => {
    mocks.quoteTrip.mockResolvedValue({
      ok: true,
      data: { distanceKm: 4, durationMinutes: 12 },
    });
    renderBooking();
    fireEvent.click(screen.getByRole("button", { name: "Use demo route" }));

    const footer = screen.getByTestId("sheet-footer");
    await waitFor(() => {
      expect(within(footer).getByText("GHC4")).toBeTruthy();
    });
    expect(within(footer).queryByText("GHC10")).toBeNull();
  });

  it("blocks booking when the server cannot price the route", async () => {
    mocks.quoteTrip.mockResolvedValue({
      ok: false,
      error: "We could not find that pick-up or drop-off. Search and pick a matching address.",
    });
    renderBooking();
    fireEvent.click(screen.getByRole("button", { name: "Use demo route" }));

    const footer = screen.getByTestId("sheet-footer");
    await waitFor(() => {
      expect(within(footer).getByRole("button", { name: "Route unavailable" })).toBeTruthy();
    });
    expect(
      within(footer).getByRole("button", { name: "Route unavailable" }).hasAttribute("disabled"),
    ).toBe(true);
  });
});
