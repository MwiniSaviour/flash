// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  city: "Tamale" as string | null,
  upcoming: [] as Array<Record<string, unknown>>,
  past: [] as Array<Record<string, unknown>>,
  restaurants: [] as Array<Record<string, unknown>>,
}));

vi.mock("@/components/events/EventsBrowser", () => ({
  EventsBrowser: ({
    events,
    scope,
  }: {
    events: Array<{ id: string }>;
    scope?: string;
  }) => (
    <div
      data-testid="events-browser"
      data-events={events.map((event) => event.id).join(",")}
      data-scope={scope}
    />
  ),
}));

vi.mock("@/components/food/FoodBrowser", () => ({
  FoodBrowser: ({
    restaurants,
    scope,
  }: {
    restaurants: Array<{ id: string }>;
    scope?: string;
  }) => (
    <div
      data-testid="food-browser"
      data-restaurants={restaurants.map((restaurant) => restaurant.id).join(",")}
      data-scope={scope}
    />
  ),
}));

vi.mock("@/components/seo/JsonLd", () => ({
  JsonLd: () => null,
}));

vi.mock("@/lib/flash/location-server", () => ({
  currentCity: async () => state.city,
}));

vi.mock("@/lib/flash/public-reads", () => ({
  publicReads: {
    upcomingEvents: async () => state.upcoming,
    pastEvents: async () => state.past,
    restaurants: async () => state.restaurants,
  },
}));

import EventsPage from "./events/page";
import FoodPage from "./food/page";

function event(id: string, city: string, date: string, distanceKm: number) {
  return { id, slug: id, title: id, city, neighbourhood: city, date, distanceKm, trending: false };
}

function restaurant(id: string, city: string, distanceKm: number) {
  return { id, slug: id, name: id, city, neighbourhood: city, distanceKm, rating: 4, ratingCount: 10 };
}

beforeEach(() => {
  state.city = "Tamale";
  state.upcoming = [];
  state.past = [];
  state.restaurants = [];
});

afterEach(cleanup);

describe("signed-in city fallbacks", () => {
  it("shows the nearest upcoming events when the customer's city has none", async () => {
    state.upcoming = [
      event("accra-far", "Accra", "2027-01-15", 9),
      event("wa-near", "Wa", "2027-01-09", 2),
    ];
    state.past = [event("accra-past", "Accra", "2026-10-24", 1)];

    render(await EventsPage());

    const browser = screen.getByTestId("events-browser");
    expect(browser.dataset.scope).toBe("nearest");
    expect(browser.dataset.events).toBe("wa-near,accra-far");
  });

  it("falls back to past events only when no upcoming events exist", async () => {
    state.past = [
      event("older", "Accra", "2026-09-01", 1),
      event("recent", "Accra", "2026-10-24", 5),
    ];

    render(await EventsPage());

    const browser = screen.getByTestId("events-browser");
    expect(browser.dataset.scope).toBe("past");
    expect(browser.dataset.events).toBe("recent,older");
  });

  it("keeps upcoming events in the customer's city first", async () => {
    state.city = "Wa";
    state.upcoming = [
      event("accra", "Accra", "2027-01-09", 1),
      event("wa", "Wa", "2027-01-15", 3),
    ];

    render(await EventsPage());

    const browser = screen.getByTestId("events-browser");
    expect(browser.dataset.scope).toBe("city");
    expect(browser.dataset.events).toBe("wa");
  });

  it("shows the nearest kitchens when the customer's city has none", async () => {
    state.restaurants = [
      restaurant("accra-far", "Accra", 8),
      restaurant("accra-near", "Accra", 1),
    ];

    render(await FoodPage());

    const browser = screen.getByTestId("food-browser");
    expect(browser.dataset.scope).toBe("nearest");
    expect(browser.dataset.restaurants).toBe("accra-near,accra-far");
  });
});
