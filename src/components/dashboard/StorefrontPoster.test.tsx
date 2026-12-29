// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import type { Restaurant } from "@/lib/flash/types";

import { StorefrontPoster } from "./StorefrontPoster";

const baseKitchen: Restaurant = {
  id: "rst-new",
  slug: "new-kitchen",
  name: "New Kitchen",
  tagline: "Fresh plates, cooked to order",
  cuisine: "Ghanaian",
  neighbourhood: "",
  city: "Wa",
  rating: 0,
  ratingCount: 0,
  deliveryFee: 0,
  etaMinutes: 30,
  distanceKm: 0,
  image: { src: "/assets/images/dish-fried-rice.jpg", alt: "A plate of fried rice" },
  menu: [],
};

async function renderPoster(restaurant: Restaurant) {
  return render(
    await StorefrontPoster({
      restaurant,
      url: `https://scaldive.scalmint.com/food/${restaurant.slug}`,
    }),
  );
}

afterEach(cleanup);

describe("StorefrontPoster", () => {
  it("shows welcoming fallbacks instead of zeros for a new kitchen", async () => {
    await renderPoster(baseKitchen);

    expect(screen.getByText("Faster delivery")).toBeTruthy();
    expect(screen.getByText("Available")).toBeTruthy();
    expect(screen.getByText("Fee confirmed at checkout")).toBeTruthy();
    expect(screen.getByText("Anywhere in Wa")).toBeTruthy();
    expect(screen.getByText("Reputation")).toBeTruthy();
    expect(screen.getByText("Trusted")).toBeTruthy();
    expect(screen.getByText("New on ScalDive")).toBeTruthy();

    const poster = screen.getByRole("article");
    expect(poster.textContent).not.toContain("0.0");
    expect(poster.textContent).not.toContain("0 ratings");
    expect(poster.textContent).not.toContain("GHC0");
    expect(poster.textContent).not.toContain("0 km");
    expect(poster.textContent).not.toContain("30 min");
  });

  it("decodes the poster photo synchronously for print", async () => {
    await renderPoster(baseKitchen);

    expect(screen.getByRole("img", { name: "A plate of fried rice" }).getAttribute("decoding")).toBe(
      "sync",
    );
  });

  it("keeps real stats once the kitchen has them", async () => {
    await renderPoster({
      ...baseKitchen,
      id: "rst-auntie-muni",
      slug: "auntie-munis-kitchen",
      name: "Auntie Muni's Kitchen",
      neighbourhood: "Osu",
      city: "Accra",
      rating: 4.8,
      ratingCount: 1240,
      deliveryFee: 15,
      etaMinutes: 25,
      distanceKm: 1.4,
    });

    expect(screen.getByText("25 min")).toBeTruthy();
    expect(screen.getByText("GHC15")).toBeTruthy();
    expect(screen.getByText("Osu")).toBeTruthy();
    expect(screen.getByText("1.4 km away")).toBeTruthy();
    expect(screen.getByText("Rated")).toBeTruthy();
    expect(screen.getByText("4.8")).toBeTruthy();
    expect(screen.getByText("1,240 ratings")).toBeTruthy();
    expect(screen.queryByText("Trusted")).toBeNull();
    expect(screen.queryByText("Faster delivery")).toBeNull();
  });
});
