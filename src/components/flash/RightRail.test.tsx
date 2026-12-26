// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  city: "Tamale" as string | null,
  upcoming: [] as Array<Record<string, unknown>>,
  past: [] as Array<Record<string, unknown>>,
  restaurants: [] as Array<Record<string, unknown>>,
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
}));

vi.mock("@/lib/env", () => ({
  getEnv: () => ({ cloudinaryCloudName: "flash-test" }),
}));

vi.mock("@/lib/flash/location-server", () => ({
  currentCity: async () => state.city,
}));

vi.mock("@/lib/flash/public-reads", () => ({
  publicReads: {
    upcomingEvents: async () => state.upcoming,
    pastEvents: async () => state.past,
    restaurants: async () => state.restaurants,
    activeOrder: async () => undefined,
  },
}));

import { RightRail } from "./RightRail";

function event(id: string, city: string, date: string, distanceKm: number) {
  return {
    id,
    slug: id,
    title: `Event ${id}`,
    city,
    neighbourhood: city,
    date,
    distanceKm,
    startTime: "19:00",
    priceFrom: 20,
    trending: false,
    image: { src: "/assets/images/event-sunset-live.jpg", alt: "Event" },
  };
}

function restaurant(id: string, city: string, distanceKm: number) {
  return {
    id,
    slug: id,
    name: `Kitchen ${id}`,
    city,
    neighbourhood: city,
    cuisine: "Ghanaian",
    etaMinutes: 20,
    distanceKm,
    rating: 4,
    ratingCount: 10,
    image: { src: "/assets/images/dish-fried-rice.jpg", alt: "Food" },
  };
}

beforeEach(() => {
  state.city = "Tamale";
  state.upcoming = [];
  state.past = [];
  state.restaurants = [];
});

afterEach(cleanup);

describe("RightRail city fallbacks", () => {
  it("shows the nearest upcoming events and kitchens instead of an empty rail", async () => {
    state.upcoming = [
      event("far", "Accra", "2027-01-15", 9),
      event("near", "Wa", "2027-01-09", 2),
    ];
    state.past = [event("past", "Accra", "2026-10-24", 1)];
    state.restaurants = [restaurant("kitchen", "Accra", 1)];

    render(await RightRail());

    expect(screen.getByRole("heading", { name: "Nearby events" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Nearby kitchens" })).toBeTruthy();
    const events = screen.getAllByRole("link").map((link) => link.textContent ?? "");
    expect(events.findIndex((text) => text.includes("Event near"))).toBeLessThan(
      events.findIndex((text) => text.includes("Event far")),
    );
    expect(events.some((text) => text.includes("Event past"))).toBe(false);
  });

  it("uses past events only when there are no upcoming events anywhere", async () => {
    state.past = [
      event("older", "Accra", "2026-09-01", 1),
      event("middle", "Accra", "2026-10-01", 3),
      event("recent", "Accra", "2026-10-24", 5),
    ];

    render(await RightRail());

    expect(screen.getByRole("heading", { name: "Recently happened" })).toBeTruthy();
    expect(screen.getByText("Event recent")).toBeTruthy();
    expect(screen.getByText("Event middle")).toBeTruthy();
    expect(screen.queryByText("Event older")).toBeNull();
    expect(screen.getByText("No kitchens listed yet.")).toBeTruthy();
  });

  it("shows honest empty copy when there is no catalogue at all", async () => {
    render(await RightRail());

    expect(screen.getByText("No events listed yet.")).toBeTruthy();
    expect(screen.getByText("No kitchens listed yet.")).toBeTruthy();
  });
});
