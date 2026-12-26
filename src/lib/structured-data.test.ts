import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  getEnv: () => ({ siteUrl: "https://scaldive.test" }),
}));

import type { Event, MenuItem, Restaurant } from "@/lib/flash/types";

import {
  eventNode,
  menuItemNode,
  organizationNode,
  restaurantNode,
  serviceNode,
} from "./structured-data";

const event: Event = {
  id: "evt-1",
  slug: "night-market",
  title: "Night Market",
  subtitle: "",
  description: "A market",
  venue: "Venue",
  neighbourhood: "Osu",
  city: "Accra",
  distanceKm: 1,
  date: "2099-01-01",
  startTime: "18:00",
  endTime: "22:00",
  image: { src: "/event.jpg", alt: "Event" },
  categories: ["Music"],
  featured: false,
  trending: false,
  live: false,
  priceFrom: 50,
  tiers: [
    {
      id: "tier-1",
      name: "General",
      description: "",
      price: 50,
      perks: [],
      available: 20,
    },
  ],
  going: 10,
  capacity: 100,
};

const dish: MenuItem = {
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
};

const restaurant: Restaurant = {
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
  menu: [dish],
};

describe("structured data", () => {
  it("uses the listing's real city and region", () => {
    const node = restaurantNode(restaurant) as {
      address: { addressLocality: string; addressRegion?: string };
    };

    expect(node.address.addressLocality).toBe("Accra");
    expect(node.address.addressRegion).toBe("Greater Accra");
  });

  it("omits an unknown region region instead of claiming Upper West", () => {
    const node = restaurantNode({ ...restaurant, city: "Tamale" }) as {
      address: { addressLocality: string; addressRegion?: string };
    };

    expect(node.address.addressLocality).toBe("Tamale");
    expect(node.address).not.toHaveProperty("addressRegion");
  });

  it("marks a sold-out event as sold out and omits offers for a past event", () => {
    const soldOut = eventNode({
      ...event,
      tiers: [{ ...event.tiers[0], available: 0 }],
    }) as { offers?: { availability?: string } };
    expect(soldOut.offers?.availability).toBe("https://schema.org/SoldOut");

    const past = eventNode({ ...event, date: "2000-01-01" }) as {
      offers?: unknown;
    };
    expect(past).not.toHaveProperty("offers");
  });

  it("uses the event's last day and keeps unlimited tiers on sale", () => {
    const running = eventNode({
      ...event,
      endDate: "2099-01-03",
      tiers: [{ ...event.tiers[0], available: 0, unlimited: true }],
    }) as { endDate?: string; offers?: { availability?: string } };
    expect(running.endDate).toBe("2099-01-03T22:00:00+00:00");
    expect(running.offers?.availability).not.toBe("https://schema.org/SoldOut");

    const finished = eventNode({
      ...event,
      date: "2000-01-01",
      endDate: "2000-01-03",
    }) as { offers?: unknown };
    expect(finished).not.toHaveProperty("offers");
  });

  it("claims only Ghana on generic service pages and Wa on Wa pages", () => {
    const generic = serviceNode({
      name: "Rides",
      description: "Rides in Ghana",
      path: "/ride",
      serviceType: "Ride-hailing",
    }) as { areaServed: { "@type": string; name: string }[] };
    expect(generic.areaServed).toEqual([{ "@type": "Country", name: "Ghana" }]);

    const wa = serviceNode({
      name: "Rides in Wa",
      description: "Rides in Wa",
      path: "/ride-hailing-wa",
      serviceType: "Ride-hailing",
      area: "Wa",
    }) as { areaServed: { name: string }[] };
    expect(wa.areaServed.map((area) => area.name)).toEqual([
      "Wa",
      "Upper West Region",
      "Ghana",
    ]);
  });

  it("describes the organisation's real service area", () => {
    const node = organizationNode() as {
      areaServed: { name: string }[];
    };
    expect(node.areaServed.map((area) => area.name)).toEqual(
      expect.arrayContaining(["Wa", "Accra", "Ghana"]),
    );
  });

  it("gives a dish a canonical menu item node with its price", () => {
    const node = menuItemNode(restaurant, dish) as {
      name: string;
      url: string;
      offers: { price: number; priceCurrency: string };
    };

    expect(node.name).toBe("Jollof");
    expect(node.url).toBe(
      "https://scaldive.test/food/test-kitchen/dish/dish-1",
    );
    expect(node.offers).toMatchObject({ price: 45, priceCurrency: "GHS" });
  });
});
