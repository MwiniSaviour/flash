import { afterEach, describe, expect, it, vi } from "vitest";

import type { Restaurant } from "@/lib/flash/types";

const state = vi.hoisted(() => ({
  kitchen: null as Restaurant | null,
  error: null as Error | null,
}));

const renderPoster = vi.hoisted(() =>
  vi.fn(async () => new Response("png", { headers: { "content-type": "image/png" } })),
);

vi.mock("@/lib/env", () => ({
  getEnv: () => ({ siteUrl: "https://scaldive.scalmint.com/" }),
}));
vi.mock("@/lib/flash/repository", () => ({
  getRestaurantBySlug: async () => {
    if (state.error) throw state.error;
    return state.kitchen;
  },
}));
vi.mock("@/lib/storefront/poster-image", () => ({
  storefrontPosterResponse: renderPoster,
}));

import { GET } from "./route";

const kitchen: Restaurant = {
  id: "rst-auntie-muni",
  slug: "auntie-munis-kitchen",
  name: "Auntie Muni's Kitchen",
  tagline: "Ghanaian home cooking",
  cuisine: "Ghanaian",
  neighbourhood: "Osu",
  city: "Accra",
  rating: 4.8,
  ratingCount: 1240,
  deliveryFee: 15,
  etaMinutes: 25,
  distanceKm: 0.9,
  image: { src: "/assets/images/dish-fried-rice.jpg", alt: "A plate of fried rice" },
  menu: [],
};

function request() {
  return new Request("https://preview.example/api/storefront/auntie-munis-kitchen/poster");
}

afterEach(() => {
  state.kitchen = null;
  state.error = null;
  renderPoster.mockClear();
});

describe("storefront poster route", () => {
  it("serves the flyer for the kitchen with the canonical page URL", async () => {
    state.kitchen = kitchen;

    const response = await GET(request(), {
      params: Promise.resolve({ slug: "auntie-munis-kitchen" }),
    });

    expect(response.status).toBe(200);
    expect(renderPoster).toHaveBeenCalledWith({
      restaurant: kitchen,
      pageUrl: "https://scaldive.scalmint.com/food/auntie-munis-kitchen",
      origin: "https://preview.example",
    });
  });

  it("returns 404 when the kitchen does not exist", async () => {
    const response = await GET(request(), {
      params: Promise.resolve({ slug: "missing-kitchen" }),
    });

    expect(response.status).toBe(404);
    expect(await response.text()).toBe("Kitchen not found.");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(renderPoster).not.toHaveBeenCalled();
  });

  it("returns 503 when the kitchen lookup fails", async () => {
    state.error = new Error("database down");
    vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await GET(request(), {
      params: Promise.resolve({ slug: "auntie-munis-kitchen" }),
    });

    expect(response.status).toBe(503);
    expect(renderPoster).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it("returns 500 when the flyer render fails", async () => {
    state.kitchen = kitchen;
    renderPoster.mockRejectedValueOnce(new Error("satori failed"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    const response = await GET(request(), {
      params: Promise.resolve({ slug: "auntie-munis-kitchen" }),
    });

    expect(response.status).toBe(500);
    expect(await response.text()).toBe("Poster unavailable.");
    vi.restoreAllMocks();
  });
});
