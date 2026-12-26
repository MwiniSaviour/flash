// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  city: "Tamale" as string | null,
  upcoming: [] as Array<Record<string, unknown>>,
  past: [] as Array<Record<string, unknown>>,
  restaurants: [] as Array<Record<string, unknown>>,
  tickets: [] as Array<Record<string, unknown>>,
  quote: {
    pickup: "Pickup Rd",
    dropoff: "Dropoff St",
    distanceKm: 3.8,
    durationMinutes: 14,
    classes: [
      {
        id: "flash-go",
        name: "Taxi",
        description: "Hired car",
        seats: 4,
        etaMinutes: 12,
        price: 28,
        perk: "Intercity",
      },
    ],
  },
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

vi.mock("@/components/home/HeroCarousel", () => ({
  HeroCarousel: ({
    slides,
    ariaLabel,
  }: {
    slides: Array<{ id: string; kind: string; badge: string; title: string }>;
    ariaLabel?: string;
  }) => (
    <div data-testid="hero" data-label={ariaLabel}>
      {slides.map((slide) => (
        <span key={`${slide.kind}-${slide.id}`} data-testid="hero-slide" data-badge={slide.badge}>
          {slide.title}
        </span>
      ))}
    </div>
  ),
}));

vi.mock("@/components/home/UpNextTile", () => ({
  UpNextTile: ({
    title,
    meta,
    sub,
    booking,
  }: {
    title: string;
    meta: string;
    sub: string;
    booking?: { dropoff?: string };
  }) => (
    <div
      data-testid="up-next-tile"
      data-title={title}
      data-meta={meta}
      data-sub={sub}
      data-dropoff={booking?.dropoff}
    />
  ),
}));

vi.mock("@/components/ride/RideBriefCard", () => ({
  RideBriefCard: () => <div data-testid="ride-brief" />,
}));

vi.mock("@/components/events/EventCards", () => ({
  EventMiniCard: ({ event }: { event: { id: string } }) => (
    <div data-testid="event-mini" data-event={event.id} />
  ),
}));

vi.mock("@/components/events/FeaturedEventCard", () => ({
  FeaturedEventCard: ({ event }: { event: { id: string } }) => (
    <div data-testid="featured-event" data-event={event.id} />
  ),
}));

vi.mock("@/components/food/RestaurantCards", () => ({
  RestaurantRailCard: ({ restaurant }: { restaurant: { id: string } }) => (
    <div data-testid="restaurant-card" data-restaurant={restaurant.id} />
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
    currentUser: async () => null,
    upcomingEvents: async () => state.upcoming,
    pastEvents: async () => state.past,
    restaurants: async () => state.restaurants,
    rideQuote: async () => state.quote,
    tickets: async () => state.tickets,
  },
}));

import HomePage from "./page";

function event(
  id: string,
  city: string,
  date: string,
  distanceKm: number,
  extra: Record<string, unknown> = {},
) {
  return {
    id,
    slug: id,
    title: id,
    subtitle: "",
    description: "",
    venue: "Venue",
    neighbourhood: city,
    city,
    distanceKm,
    date,
    startTime: "19:00",
    endTime: "22:00",
    image: { src: "/event.jpg", alt: "Event" },
    categories: ["Music"],
    featured: false,
    trending: false,
    live: false,
    priceFrom: 20,
    tiers: [],
    going: 0,
    capacity: 100,
    ...extra,
  };
}

function restaurant(id: string, city: string, distanceKm: number, extra: Record<string, unknown> = {}) {
  return {
    id,
    slug: id,
    name: id,
    tagline: "",
    cuisine: "Ghanaian",
    neighbourhood: city,
    city,
    rating: 4,
    ratingCount: 10,
    deliveryFee: 5,
    etaMinutes: 20,
    distanceKm,
    image: { src: "/food.jpg", alt: "Food" },
    menu: [],
    ...extra,
  };
}

function ticket(id: string, eventId: string, quantity: number, status = "confirmed") {
  return {
    id,
    eventId,
    tierId: "tier",
    tierName: "General",
    quantity,
    status,
    reference: `REF-${id}`,
    purchasedAt: "2026-12-01T10:00:00.000Z",
  };
}

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("home discovery", () => {
  it("falls back to the nearest upcoming events and kitchens when the customer's city has none", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 26, 12, 0, 0));
    state.city = "Tamale";
    state.upcoming = [
      event("accra-far", "Accra", "2027-01-15", 9),
      event("wa-near", "Wa", "2027-01-09", 2),
    ];
    state.past = [event("accra-past", "Accra", "2026-10-24", 1)];
    state.restaurants = [restaurant("accra-kitchen", "Accra", 1)];
    state.tickets = [];

    render(await HomePage());

    expect(screen.getByTestId("featured-event").dataset.event).toBe("wa-near");
    expect(screen.getAllByTestId("event-mini").map((node) => node.dataset.event)).toEqual([
      "accra-far",
    ]);
    expect(screen.getByTestId("restaurant-card").dataset.restaurant).toBe("accra-kitchen");
    expect(screen.getByTestId("hero").dataset.label).toBe("Upcoming near Tamale and kitchens");
    expect(screen.getAllByTestId("hero-slide").map((node) => node.dataset.badge)).toEqual([
      "Nearest upcoming",
      "Nearest upcoming",
      "Nearby kitchen",
    ]);
    expect(document.body.textContent).not.toContain("accra-past");
  });

  it("shows past events only when no upcoming events exist", async () => {
    state.city = "Tamale";
    state.upcoming = [];
    state.past = [
      event("older", "Accra", "2026-09-01", 1),
      event("recent", "Accra", "2026-10-24", 5),
    ];
    state.restaurants = [restaurant("accra-kitchen", "Accra", 1)];
    state.tickets = [];

    render(await HomePage());

    expect(screen.getByTestId("featured-event").dataset.event).toBe("recent");
    expect(screen.getAllByTestId("event-mini").map((node) => node.dataset.event)).toEqual(["older"]);
    expect(screen.getByText("Recent Events")).toBeTruthy();
    expect(screen.getByTestId("hero").dataset.label).toBe("Recent events and kitchens");
    expect(screen.getAllByTestId("hero-slide")[0]?.dataset.badge).toBe("Past event");
  });

  it("uses the real ride classes and ticket data without suggesting a default journey", async () => {
    state.city = "Wa";
    state.upcoming = [
      event("wa-show", "Wa", "2027-01-09", 2, { title: "Wa Live", trending: true }),
    ];
    state.past = [];
    state.restaurants = [restaurant("wa-kitchen", "Wa", 2)];
    state.tickets = [
      ticket("t1", "wa-show", 2),
      ticket("t2", "wa-show", 1, "pending"),
      ticket("t3", "wa-show", 5, "used"),
    ];

    render(await HomePage());

    const tiles = screen.getAllByTestId("up-next-tile");
    const rideTile = tiles.find((node) => node.dataset.title?.startsWith("Book a"));
    const ticketTile = tiles.find((node) => node.dataset.title === "Your tickets");

    expect(rideTile?.dataset.title).toBe("Book a taxi near you");
    expect(rideTile?.dataset.meta).toBe("12 min away · from GHC28");
    expect(rideTile?.dataset.sub).toBe("Pick-up and drop-off near you");
    expect(rideTile?.dataset.dropoff).toBeUndefined();

    expect(ticketTile?.dataset.meta).toBe("3 tickets upcoming");
    expect(ticketTile?.dataset.sub).toBe("Next: Wa Live");

    expect(document.body.textContent).not.toContain("Taxi to Labadi");
    expect(document.body.textContent).not.toContain("4 upcoming");
    expect(document.body.textContent).not.toContain("Sunset Live Sessions");
  });
});
