import { describe, expect, it } from "vitest";

import { selectEventsForCity, selectRestaurantsForCity } from "./discovery";
import type { Event, Restaurant } from "./types";

function event(
  overrides: Partial<Event> & Pick<Event, "id" | "city" | "date" | "distanceKm">,
): Event {
  return {
    slug: overrides.id,
    title: overrides.id,
    subtitle: "",
    description: "",
    venue: "Venue",
    neighbourhood: overrides.city,
    startTime: "19:00",
    endTime: "22:00",
    image: { src: "/event.jpg", alt: "Event" },
    categories: ["Music"],
    featured: false,
    trending: false,
    live: false,
    priceFrom: 10,
    tiers: [],
    going: 0,
    capacity: 100,
    ...overrides,
  };
}

function restaurant(
  overrides: Partial<Restaurant> & Pick<Restaurant, "id" | "city" | "distanceKm">,
): Restaurant {
  return {
    slug: overrides.id,
    name: overrides.id,
    tagline: "",
    cuisine: "Ghanaian",
    neighbourhood: overrides.city,
    rating: 4,
    ratingCount: 10,
    deliveryFee: 5,
    etaMinutes: 20,
    image: { src: "/food.jpg", alt: "Food" },
    menu: [],
    ...overrides,
  };
}

describe("selectEventsForCity", () => {
  const waUpcoming = event({ id: "wa-upcoming", city: "Wa", date: "2027-01-09", distanceKm: 2 });
  const accraUpcoming = event({ id: "accra-upcoming", city: "Accra", date: "2027-01-15", distanceKm: 1 });
  const accraPast = event({ id: "accra-past", city: "Accra", date: "2026-10-24", distanceKm: 1 });

  it("keeps upcoming events in the customer's city first", () => {
    const result = selectEventsForCity([accraUpcoming, waUpcoming], [accraPast], "Wa");

    expect(result.scope).toBe("city");
    expect(result.events.map((item) => item.id)).toEqual(["wa-upcoming"]);
  });

  it("falls back to the nearest upcoming events when the city has none", () => {
    const far = event({ id: "far", city: "Accra", date: "2027-01-15", distanceKm: 9 });
    const near = event({ id: "near", city: "Accra", date: "2027-01-16", distanceKm: 2 });

    const result = selectEventsForCity([far, near], [accraPast], "Tamale");

    expect(result.scope).toBe("nearest");
    expect(result.events.map((item) => item.id)).toEqual(["near", "far"]);
  });

  it("falls back to past events only when there are no upcoming events anywhere", () => {
    const older = event({ id: "older", city: "Accra", date: "2026-09-01", distanceKm: 1 });
    const recent = event({ id: "recent", city: "Accra", date: "2026-10-24", distanceKm: 5 });

    const result = selectEventsForCity([], [older, recent], "Tamale");

    expect(result.scope).toBe("past");
    expect(result.events.map((item) => item.id)).toEqual(["recent", "older"]);
  });

  it("prefers past events in the customer's city before other cities", () => {
    const waPast = event({ id: "wa-past", city: "Wa", date: "2026-09-01", distanceKm: 2 });
    const accraPast = event({ id: "accra-past", city: "Accra", date: "2026-10-24", distanceKm: 1 });

    const result = selectEventsForCity([], [accraPast, waPast], "Wa");

    expect(result.scope).toBe("past");
    expect(result.events.map((item) => item.id)).toEqual(["wa-past"]);
  });

  it("shows all upcoming events when no city is known", () => {
    const result = selectEventsForCity([accraUpcoming, waUpcoming], [accraPast], null);

    expect(result.scope).toBe("all");
    expect(result.events.map((item) => item.id)).toEqual(["wa-upcoming", "accra-upcoming"]);
  });

  it("puts trending events first when requested and applies the limit after fallback", () => {
    const plain = event({ id: "plain", city: "Wa", date: "2027-01-09", distanceKm: 1 });
    const trending = event({
      id: "trending",
      city: "Wa",
      date: "2027-02-01",
      distanceKm: 4,
      trending: true,
    });

    const result = selectEventsForCity([plain, trending], [], "Wa", {
      limit: 1,
      preferTrending: true,
    });

    expect(result.events.map((item) => item.id)).toEqual(["trending"]);
  });
});

describe("selectRestaurantsForCity", () => {
  const wa = restaurant({ id: "wa", city: "Wa", distanceKm: 3 });
  const accraNear = restaurant({ id: "accra-near", city: "Accra", distanceKm: 1 });
  const accraFar = restaurant({ id: "accra-far", city: "Accra", distanceKm: 8 });

  it("keeps kitchens in the customer's city first", () => {
    const result = selectRestaurantsForCity([accraNear, wa], "Wa");

    expect(result.scope).toBe("city");
    expect(result.restaurants.map((item) => item.id)).toEqual(["wa"]);
  });

  it("falls back to the nearest kitchens when the city has none", () => {
    const result = selectRestaurantsForCity([accraFar, accraNear], "Tamale");

    expect(result.scope).toBe("nearest");
    expect(result.restaurants.map((item) => item.id)).toEqual(["accra-near", "accra-far"]);
  });

  it("returns an empty selection when there are no kitchens", () => {
    const result = selectRestaurantsForCity([], "Wa");

    expect(result.scope).toBe("empty");
    expect(result.restaurants).toEqual([]);
  });

  it("sorts by popularity when no city is known and applies the limit", () => {
    const popular = restaurant({
      id: "popular",
      city: "Accra",
      distanceKm: 9,
      rating: 5,
      ratingCount: 100,
    });
    const quiet = restaurant({ id: "quiet", city: "Wa", distanceKm: 1, rating: 4, ratingCount: 2 });

    const result = selectRestaurantsForCity([quiet, popular], null, { limit: 1 });

    expect(result.scope).toBe("all");
    expect(result.restaurants.map((item) => item.id)).toEqual(["popular"]);
  });
});
