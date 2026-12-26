// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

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

import type { MenuItem } from "@/lib/flash/types";

import { MenuItemCard } from "./MenuItemCards";

const item: MenuItem = {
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

afterEach(cleanup);

describe("MenuItemCard selection", () => {
  it("offers the add button while the dish is not in the bag", () => {
    const onAdd = vi.fn();
    render(
      <MenuItemCard
        item={item}
        href="/food/auntie/dish/mi-jollof"
        quantity={0}
        onAdd={onAdd}
        onDecrement={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Add Party jollof to your cart" }));

    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Remove one Party jollof" })).toBeNull();
    expect(screen.getByText("Party jollof").closest(".relative.w-\\[160px\\]")?.querySelector(".outline-brand")).toBeNull();
  });

  it("keeps the selected poster highlighted with an orange outline, a check and a working stepper", () => {
    const onAdd = vi.fn();
    const onDecrement = vi.fn();
    render(
      <MenuItemCard
        item={item}
        href="/food/auntie/dish/mi-jollof"
        quantity={2}
        onAdd={onAdd}
        onDecrement={onDecrement}
      />,
    );

    const card = screen.getByText("Party jollof").closest(".relative.w-\\[160px\\]");
    const poster = screen.getByAltText("A plate of jollof rice").parentElement?.parentElement;
    const selectedGround = poster?.querySelector(":scope > .outline-brand");

    expect(selectedGround?.className).toContain("bg-surface");
    expect(selectedGround?.className).toContain("outline-brand");
    expect(selectedGround?.className).not.toContain("bg-brand-soft");
    expect(selectedGround?.contains(screen.getByText("Party jollof"))).toBe(false);
    expect(poster?.contains(screen.getByText("Party jollof"))).toBe(false);
    expect(card?.querySelector(".lucide-check")).not.toBeNull();
    expect(screen.queryByText(/in bag/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Add Party jollof to your cart" })).toBeNull();
    expect(screen.getByText("2")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Remove one Party jollof" }));
    fireEvent.click(screen.getByRole("button", { name: "Add one more Party jollof" }));

    expect(onDecrement).toHaveBeenCalledTimes(1);
    expect(onAdd).toHaveBeenCalledTimes(1);
  });
});
