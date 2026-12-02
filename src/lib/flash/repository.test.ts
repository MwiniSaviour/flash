import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => null,
}));
vi.mock("@/lib/auth/server", () => ({
  currentRole: async () => "customer",
  currentUserId: async () => null,
  currentClerkIdentity: async () => null,
}));
vi.mock("@/lib/dispatch/client", () => ({
  dispatchConfigured: () => false,
  getDispatchJob: async () => null,
}));
vi.mock("@/lib/notifications/service", () => ({
  notifyCompletion: async () => {},
}));
vi.mock("@/lib/payments/service", () => ({
  releaseDriverPayoutForDispatch: async () => {},
}));

import * as repository from "./repository";

const reads: [string, () => Promise<unknown>][] = [
  ["listEvents", () => repository.listEvents()],

  ["getFeaturedEvent", () => repository.getFeaturedEvent()],
  ["getUpcomingEvents", () => repository.getUpcomingEvents()],
  ["getTrendingEvents", () => repository.getTrendingEvents()],
  ["listRestaurants", () => repository.listRestaurants()],
  ["getTrendingRestaurants", () => repository.getTrendingRestaurants()],
  ["getRideQuote", () => repository.getRideQuote()],
  ["getSavedPlaces", () => repository.getSavedPlaces()],
  ["listTickets", () => repository.listTickets()],
  ["listTicketRequests", () => repository.listTicketRequests()],
  ["listUserPayments", () => repository.listUserPayments()],
  ["listBookings", () => repository.listBookings()],
  ["getCurrentUser", () => repository.getCurrentUser()],
  ["listMyKitchens", () => repository.listMyKitchens()],
  ["listBusinesses", () => repository.listBusinesses()],
  ["isBusinessAccount", () => repository.isBusinessAccount()],
  ["listMyEvents", () => repository.listMyEvents()],
  ["listEventsForBusiness", () => repository.listEventsForBusiness("business")],
  ["listIncomingOrders", () => repository.listIncomingOrders("kitchen")],
  ["listIncomingTickets", () => repository.listIncomingTickets(["event"])],
  ["listCustomers", () => repository.listCustomers("business", "restaurant")],
  ["listDeliveries", () => repository.listDeliveries()],
  ["listPastDeliveries", () => repository.listPastDeliveries()],
];

const optionalReads: [string, () => Promise<unknown>][] = [
  ["getEventBySlug", () => repository.getEventBySlug("slug")],
  ["getEventById", () => repository.getEventById("id")],
  ["getRestaurantBySlug", () => repository.getRestaurantBySlug("slug")],
  ["getActiveOrder", () => repository.getActiveOrder()],
  ["listKitchen", () => repository.listKitchen("business")],
  ["getDelivery", () => repository.getDelivery("id")],
];

describe("repository reads without a database", () => {
  it("serves the seeded catalogue so public pages stay fetchable", async () => {
    const events = await repository.listEvents();
    const restaurants = await repository.listRestaurants();
    expect(events.length).toBeGreaterThan(0);
    expect(restaurants.length).toBeGreaterThan(0);
  });

  it("leaves unknown optional records unresolved", async () => {
    await expect(repository.getEventBySlug("missing")).resolves.toBeUndefined();
    await expect(repository.getDelivery("missing")).resolves.toBeUndefined();
  });

  it.each(reads)("%s does not throw when no database is configured", async (_name, read) => {
    await expect(read()).resolves.toBeDefined();
  });

  it.each(optionalReads)("%s resolves empty when no database is configured", async (_name, read) => {
    await expect(read()).resolves.toBeUndefined();
  });
});
