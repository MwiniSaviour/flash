import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  getEnv: () => ({ siteUrl: "https://scaldive.test" }),
}));
vi.mock("@/lib/flash/repository", () => ({
  listEvents: vi.fn(),
  listRestaurants: vi.fn(),
}));

import { listEvents, listRestaurants } from "@/lib/flash/repository";
import sitemap from "./sitemap";

beforeEach(() => {
  vi.mocked(listEvents).mockResolvedValue([]);
  vi.mocked(listRestaurants).mockResolvedValue([]);
});

describe("sitemap", () => {
  it("includes /blog as a monthly, moderate-priority route", async () => {
    const routes = await sitemap();
    const blog = routes.find((route) => route.url === "https://scaldive.test/blog");

    expect(blog).toBeTruthy();
    expect(blog?.changeFrequency).toBe("monthly");
    expect(blog?.priority).toBe(0.5);
  });

  it("keeps every existing static public page", async () => {
    const routes = await sitemap();
    const urls = routes.map((route) => route.url);

    for (const path of [
      "",
      "/wa",
      "/event-tickets-wa",
      "/food-delivery-wa",
      "/ride-hailing-wa",
      "/parcel-delivery-wa",
      "/things-to-do-in-wa",
      "/events",
      "/food",
      "/ride",
      "/parcel",
      "/about",
      "/how-it-works",
      "/faq",
      "/contact",
      "/for-business",
      "/business/apply",
      "/terms",
      "/privacy",
      "/cookies",
      "/refunds",
      "/business-terms",
      "/data-deletion",
      "/data-safety",
    ]) {
      expect(urls).toContain(`https://scaldive.test${path}`);
    }
    expect(urls.some((url) => url.includes("/admin"))).toBe(false);
  });
});
