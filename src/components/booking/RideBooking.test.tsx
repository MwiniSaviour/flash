// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/auth/SignInGate", () => ({
  SignInGate: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/flash/ToastProvider", () => ({
  useToast: () => vi.fn(),
}));
vi.mock("@/lib/flash/actions", () => ({
  requestRide: vi.fn(),
}));
vi.mock("@/lib/payments/inline", () => ({
  payWithIntent: vi.fn(),
}));
vi.mock("@/components/flash/Sheet", () => ({
  Sheet: ({ children, footer }: { children: ReactNode; footer?: ReactNode }) => (
    <div>
      {children}
      <div>{footer}</div>
    </div>
  ),
}));
vi.mock("@/components/flash/LocationFields", () => ({
  LocationFields: () => <div data-testid="location-fields" />,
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

afterEach(cleanup);

function renderBooking() {
  return render(
    <RideBooking
      quote={rideQuote}
      savedPlaces={[]}
      rates={demoTransportRates}
      onClose={() => {}}
    />,
  );
}

function classButton(name: string) {
  return screen.getByRole("button", { name: new RegExp(`\\b${name}.*Up to \\d+`, "i") });
}

describe("RideBooking vehicle choices", () => {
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
});
