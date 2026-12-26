// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  searchPlaces: vi.fn(),
}));

vi.mock("@/components/auth/SignInGate", () => ({
  SignInGate: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/flash/ToastProvider", () => ({
  useToast: () => vi.fn(),
}));
vi.mock("@/lib/flash/actions", () => ({
  sendParcel: vi.fn(),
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
    onSavedPlace,
  }: {
    pickup: string;
    dropoff: string;
    savedPlaces?: Array<{ id: string; label: string; detail: string }>;
    onPickupChange: (value: string, point?: { lat: number; lng: number }) => void;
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

import { demoTransportRates } from "@/lib/flash/pricing";

import { ParcelBooking } from "./ParcelBooking";

afterEach(() => {
  cleanup();
  mocks.searchPlaces.mockReset();
});

describe("ParcelBooking saved destinations", () => {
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

    render(
      <ParcelBooking
        savedPlaces={[
          { id: "ride-suggestion-1", label: "Labadi Beach", detail: "Labadi Beach, Accra" },
        ]}
        rates={demoTransportRates}
        onClose={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Use saved destination" }));

    expect(mocks.searchPlaces).toHaveBeenCalledWith("Labadi Beach, Accra", expect.any(AbortSignal));
    expect(screen.getByRole("status").textContent).toContain("Finding that saved destination");

    await waitFor(() => {
      expect(within(screen.getByTestId("sheet-footer")).getByText("Send parcel")).toBeTruthy();
    });
    expect(screen.getByTestId("location-fields").dataset.dropoff).toBe("Labadi Beach, Accra");
  });
});
