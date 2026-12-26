// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children?: ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
}));

import { CartProvider } from "@/lib/cart";
import type { MenuItem, Restaurant } from "@/lib/flash/types";

import { RestaurantDetail } from "./RestaurantDetail";

const jollof: MenuItem = {
  id: "mi-jollof",
  name: "Party jollof",
  description: "Smoky jollof rice, chicken and plantain",
  price: 45,
  image: { src: "/assets/images/dish-fried-rice.jpg", alt: "A plate of jollof rice" },
  popular: true,
  vegetarian: false,
  sizes: [{ id: "regular", name: "Regular", price: 45 }],
  toppings: [],
  tagline: "Smoky and hot",
};

const waakye: MenuItem = {
  id: "mi-waakye",
  name: "Waakye",
  description: "Rice and beans with shito and egg",
  price: 30,
  image: { src: "/assets/images/dish-brunch-spread.jpg", alt: "A table spread of brunch plates" },
  popular: false,
  vegetarian: false,
  sizes: [{ id: "regular", name: "Regular", price: 30 }],
  toppings: [],
  tagline: "A proper bowl",
};

const restaurant: Restaurant = {
  id: "rst-auntie-muni",
  slug: "auntie-munis-kitchen",
  name: "Auntie Muni's Kitchen",
  tagline: "Ghanaian home cooking, packed to travel",
  cuisine: "Ghanaian",
  neighbourhood: "Osu",
  city: "Accra",
  rating: 4.8,
  ratingCount: 1240,
  deliveryFee: 15,
  etaMinutes: 30,
  distanceKm: 0.9,
  image: { src: "/assets/images/dish-fried-rice.jpg", alt: "Fried rice with chicken" },
  menu: [jollof, waakye],
};

function renderDetail() {
  return render(
    <CartProvider>
      <RestaurantDetail restaurant={restaurant} />
    </CartProvider>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(cleanup);

describe("RestaurantDetail quick quantities", () => {
  it("adds, increments and removes a dish from the recommended rail", () => {
    renderDetail();

    fireEvent.click(screen.getByRole("button", { name: "Add Party jollof to your cart" }));
    expect(screen.getByRole("link", { name: "View cart" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Add one more Party jollof" }));
    expect(screen.getByText("2")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Remove one Party jollof" }));
    expect(screen.getByText("1")).toBeTruthy();
    expect(screen.getByRole("link", { name: "View cart" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Remove one Party jollof" }));
    expect(screen.queryByRole("button", { name: "Remove one Party jollof" })).toBeNull();
    expect(screen.queryByRole("link", { name: "View cart" })).toBeNull();
    expect(screen.getByRole("button", { name: "Add Party jollof to your cart" })).toBeTruthy();
  });

  it("removes a dish from the full menu list", () => {
    renderDetail();

    fireEvent.click(screen.getByRole("button", { name: "View all" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Waakye to your cart" }));
    expect(screen.getByText("1")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Remove one Waakye" }));

    expect(screen.queryByRole("button", { name: "Remove one Waakye" })).toBeNull();
    expect(screen.getByRole("button", { name: "Add Waakye to your cart" })).toBeTruthy();
  });
});
