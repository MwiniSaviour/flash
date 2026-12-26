// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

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

vi.mock("@/components/events/EventsBrowser", () => ({
  EventsBrowser: () => <div data-testid="events-browser" />,
}));

vi.mock("@/components/food/FoodBrowser", () => ({
  FoodBrowser: () => <div data-testid="food-browser" />,
}));

vi.mock("@/components/ride/RideScreen", () => ({
  RideScreen: () => <div data-testid="ride-screen" />,
}));

vi.mock("@/components/parcel/ParcelScreen", () => ({
  ParcelScreen: () => <div data-testid="parcel-screen" />,
}));

vi.mock("@/components/flash/SignInPrompt", () => ({
  SignInPrompt: () => <div data-testid="sign-in-prompt" />,
}));

vi.mock("@/components/seo/JsonLd", () => ({
  JsonLd: () => null,
}));

vi.mock("@/lib/flash/location-server", () => ({
  currentCity: async () => "Wa",
}));

vi.mock("@/lib/flash/public-reads", () => ({
  publicReads: {
    upcomingEvents: async () => [],
    pastEvents: async () => [],
    restaurants: async () => [],
    savedPlaces: async () => [],
    rideSuggestions: async () => [],
    currentUser: async () => null,
    deliveries: async () => [],
  },
}));

import EventsPage from "./events/page";
import FoodPage from "./food/page";
import ParcelPage from "./parcel/page";
import RidePage from "./ride/page";

afterEach(cleanup);

const ROADMAP_COPY = "ScalDive is built in Wa and Wa leads the roadmap.";

describe("service pages", () => {
  it("does not render the road-map promo or marketing buttons on the ride page", async () => {
    const { container } = render(await RidePage());

    expect(container.textContent).not.toContain(ROADMAP_COPY);
    expect(screen.queryByRole("heading", { name: "Book a ride in Wa" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Rides in Wa" })).toBeNull();
    expect(screen.queryByRole("link", { name: "ScalDive in Wa" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Send a parcel" })).toBeNull();
  });

  it("does not render the road-map promo or marketing buttons on the events page", async () => {
    const { container } = render(await EventsPage());

    expect(screen.getByTestId("events-browser")).toBeTruthy();
    expect(container.textContent).not.toContain(ROADMAP_COPY);
    expect(screen.queryByRole("heading", { name: "Event tickets in Wa" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Event tickets in Wa" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Things to do in Wa" })).toBeNull();
  });

  it("does not render the road-map promo or marketing buttons on the food page", async () => {
    const { container } = render(await FoodPage());

    expect(screen.getByTestId("food-browser")).toBeTruthy();
    expect(container.textContent).not.toContain(ROADMAP_COPY);
    expect(screen.queryByRole("heading", { name: "Food delivery in Wa" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Food delivery in Wa" })).toBeNull();
    expect(screen.queryByRole("link", { name: "List your kitchen" })).toBeNull();
  });

  it("does not render the road-map promo or marketing buttons on the parcel page", async () => {
    const { container } = render(await ParcelPage());

    expect(container.textContent).not.toContain(ROADMAP_COPY);
    expect(screen.queryByRole("heading", { name: "Send a parcel in Wa" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Parcel delivery in Wa" })).toBeNull();
    expect(screen.queryByRole("link", { name: "ScalDive in Wa" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Book a ride" })).toBeNull();
  });
});
