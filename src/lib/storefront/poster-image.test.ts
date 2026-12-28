import { describe, expect, it } from "vitest";

import type { Restaurant } from "@/lib/flash/types";

import { storefrontPosterResponse } from "./poster-image";

const newKitchen: Restaurant = {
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

describe("storefrontPosterResponse", () => {
  it(
    "renders a downloadable PNG flyer with the fallback copy",
    async () => {
      const response = await storefrontPosterResponse({
        restaurant: newKitchen,
        pageUrl: "https://scaldive.scalmint.com/food/new-kitchen",
        origin: "http://localhost:3000",
      });

      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toContain("image/png");
      expect(response.headers.get("content-disposition")).toBe(
        'attachment; filename="new-kitchen-scaldive-flyer.png"',
      );
      expect(response.headers.get("cache-control")).toBe("no-store");

      const bytes = new Uint8Array(await response.arrayBuffer());
      expect(Array.from(bytes.slice(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
      expect(bytes.byteLength).toBeGreaterThan(10000);
    },
    30000,
  );

  it(
    "still renders a flyer when the photograph cannot be loaded",
    async () => {
      const response = await storefrontPosterResponse({
        restaurant: {
          ...newKitchen,
          slug: "broken-photo",
          image: { src: "https://invalid.example/photo.jpg", alt: "Missing photo" },
        },
        pageUrl: "https://scaldive.scalmint.com/food/broken-photo",
        origin: "http://localhost:3000",
      });

      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toContain("image/png");
      const bytes = new Uint8Array(await response.arrayBuffer());
      expect(bytes.byteLength).toBeGreaterThan(5000);
    },
    30000,
  );
});
