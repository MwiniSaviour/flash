// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const cart = {
    lines: [
      {
        lineId: "mi-jollof:large",
        menuItemId: "mi-jollof",
        name: "Jollof",
        listPrice: 45,
        price: 45,
        discountPercent: 0,
        quantity: 1,
        restaurant: {
          id: "rst-auntie-muni",
          name: "Auntie Muni",
          deliveryFee: 8,
          distanceKm: 2.1,
          etaMinutes: 28,
          neighbourhood: "Osu",
        },
        size: "Large",
        toppings: [],
        image: { src: "/assets/images/jollof.jpg", alt: "A plate of jollof rice" },
      },
    ],
    restaurant: {
      id: "rst-auntie-muni",
      name: "Auntie Muni",
      deliveryFee: 8,
      distanceKm: 2.1,
      etaMinutes: 28,
      neighbourhood: "Osu",
    },
    restaurantId: "rst-auntie-muni",
    restaurantName: "Auntie Muni",
    count: 1,
    subtotal: 45,
    discount: 0,
    setQuantity: vi.fn(),
    clear: vi.fn(),
  };

  return {
    cart,
    placeOrder: vi.fn(),
    payWithIntent: vi.fn(),
    notify: vi.fn(),
  };
});

vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={String(href)}>{children}</a>
  ),
}));
vi.mock("@/components/auth/SignInGate", () => ({
  SignInGate: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/flash/ToastProvider", () => ({
  useToast: () => mocks.notify,
}));
vi.mock("@/lib/cart", () => ({
  useCart: () => mocks.cart,
}));
vi.mock("@/lib/flash/actions", () => ({
  placeOrder: mocks.placeOrder,
}));
vi.mock("@/lib/payments/inline", () => ({
  payWithIntent: mocks.payWithIntent,
}));
vi.mock("@/components/flash/device-location", () => ({
  MAX_USABLE_ACCURACY_M: 100,
  getBestDevicePosition: vi.fn(),
  getDevicePosition: vi.fn(),
}));
vi.mock("@/lib/flash/places", () => ({
  nearbyPlaces: vi.fn(),
  reverseGeocode: vi.fn(),
  searchPlaces: vi.fn(),
}));

import { FoodCheckout } from "./FoodCheckout";
import { demoTransportRates } from "@/lib/flash/pricing";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.placeOrder.mockResolvedValue({
    ok: true,
    data: {
      id: "ord-1",
      reference: "FLS-1",
      number: "1001",
      total: 53,
      etaMinutes: 28,
      demo: false,
    },
  });
});

afterEach(cleanup);

describe("FoodCheckout delivery address", () => {
  it("sets a grey address field inside a white card with precise location", () => {
    render(<FoodCheckout rates={demoTransportRates} />);

    const input = screen.getByRole("combobox", { name: "Delivery address" });
    const card = input.closest(".bg-surface");

    expect(input.className).toContain("bg-surface-2");
    expect(card).not.toBeNull();
    expect(card?.textContent).toContain("Where should it go?");
    expect(screen.getByRole("button", { name: /use precise location/i })).toBeTruthy();
  });

  it("shows a recoverable message when the order action throws", async () => {
    mocks.placeOrder.mockRejectedValue(new Error("Database is not configured"));
    render(<FoodCheckout rates={demoTransportRates} />);

    fireEvent.click(screen.getByRole("button", { name: /place order/i }));

    await waitFor(() =>
      expect(mocks.notify).toHaveBeenCalledWith("We could not place that order. Try again."),
    );
  });
});
