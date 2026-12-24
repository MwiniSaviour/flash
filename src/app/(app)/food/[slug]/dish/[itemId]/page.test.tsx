// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  getEnv: () => ({ siteUrl: "https://scaldive.test" }),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("@/components/food/DishOrder", () => ({
  DishOrder: () => <div data-testid="dish-order" />,
}));
vi.mock("@/components/seo/JsonLd", () => ({
  JsonLd: ({ data }: { data: unknown }) => (
    <pre data-testid="json-ld">{JSON.stringify(data)}</pre>
  ),
}));
vi.mock("@/lib/flash/public-reads", () => {
  const restaurant = {
    id: "rst-1",
    slug: "test-kitchen",
    name: "Test Kitchen",
    tagline: "Home cooking",
    cuisine: "Ghanaian",
    neighbourhood: "Osu",
    city: "Accra",
    rating: 4.8,
    ratingCount: 10,
    deliveryFee: 10,
    etaMinutes: 30,
    distanceKm: 1,
    image: { src: "/cover.jpg", alt: "Kitchen" },
    menu: [
      {
        id: "dish-1",
        name: "Jollof",
        description: "Smoky jollof",
        price: 45,
        image: { src: "/dish.jpg", alt: "Jollof" },
        popular: true,
        vegetarian: false,
        sizes: [],
        toppings: [],
        tagline: "",
      },
    ],
  };

  return {
    publicReads: {
      restaurant: async (slug: string) => (slug === restaurant.slug ? restaurant : undefined),
    },
  };
});

import DishPage, { generateMetadata } from "./page";

afterEach(cleanup);

describe("dish page SEO", () => {
  it("uses the kitchen's real city in metadata, canonical, and menu item JSON-LD", async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ slug: "test-kitchen", itemId: "dish-1" }),
    });

    expect(String(metadata.title)).toContain("Jollof");
    expect(String(metadata.title)).toContain("Accra");
    expect(metadata.alternates).toEqual({
      canonical: "/food/test-kitchen/dish/dish-1",
    });
    expect(String(metadata.description)).toContain("Accra");

    render(
      await DishPage({
        params: Promise.resolve({ slug: "test-kitchen", itemId: "dish-1" }),
      }),
    );

    expect(screen.getByTestId("dish-order")).toBeTruthy();
    expect(screen.getByTestId("json-ld").textContent).toContain('"@type":"MenuItem"');
    expect(screen.getByTestId("json-ld").textContent).toContain(
      "https://scaldive.test/food/test-kitchen/dish/dish-1",
    );
  });
});
