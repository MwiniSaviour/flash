// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  getEnv: () => ({ siteUrl: "https://scaldive.test" }),
}));
vi.mock("@/lib/flash/location-server", () => ({
  currentCity: async () => null,
}));
vi.mock("@/lib/flash/public-reads", () => ({
  publicReads: {
    events: async () => [],
    upcomingEvents: async () => [],
    pastEvents: async () => [],
    trendingEvents: async () => [],
    restaurants: async () => [],
    promoBanners: async () => [],
    trendingRestaurants: async () => [],
    rideQuote: async () => ({
      pickup: "",
      dropoff: "",
      distanceKm: 0,
      durationMinutes: 0,
      classes: [],
    }),
    currentUser: async () => null,
    savedPlaces: async () => [],
    rideSuggestions: async () => [],
    deliveries: async () => [],
  },
}));

import { metadata as eventsMetadata } from "./events/page";
import { metadata as foodMetadata } from "./food/page";
import { metadata as parcelMetadata } from "./parcel/page";
import { metadata as rideMetadata } from "./ride/page";

describe("generic catalogue metadata", () => {
  it.each([
    ["food", foodMetadata],
    ["events", eventsMetadata],
    ["ride", rideMetadata],
    ["parcel", parcelMetadata],
  ])("%s targets Ghana instead of only Wa", (_name, metadata) => {
    expect(String(metadata.title)).toContain("Ghana");
    expect(String(metadata.title)).not.toContain("Wa");
    expect(String(metadata.description)).toContain("Ghana");
  });
});
