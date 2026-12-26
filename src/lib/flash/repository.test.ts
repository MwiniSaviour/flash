import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  getEnv: () => ({
    cloudinaryCloudName: "flash-test",
    cloudinaryFolder: "flash",
  }),
}));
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

import { SELLER_IMAGE_PLACEHOLDER_SRC } from "@/lib/media/seller-images";

import type { EventRow, MenuItemRow, RestaurantRow } from "./rows";
import * as repository from "./repository";

const reads: [string, () => Promise<unknown>][] = [
  ["listEvents", () => repository.listEvents()],
  ["getEventBySlug", () => repository.getEventBySlug("slug")],
  ["getEventById", () => repository.getEventById("id")],
  ["listPurchasedEvents", () => repository.listPurchasedEvents()],
  ["getFeaturedEvent", () => repository.getFeaturedEvent()],
  ["getUpcomingEvents", () => repository.getUpcomingEvents()],
  ["getPastEvents", () => repository.getPastEvents()],
  ["getTrendingEvents", () => repository.getTrendingEvents()],
  ["listRestaurants", () => repository.listRestaurants()],
  ["getRestaurantBySlug", () => repository.getRestaurantBySlug("slug")],
  ["getTrendingRestaurants", () => repository.getTrendingRestaurants()],
  ["getRideQuote", () => repository.getRideQuote()],
  ["getSavedPlaces", () => repository.getSavedPlaces()],
  ["getFrequentRideDestinations", () => repository.getFrequentRideDestinations()],
  ["listTickets", () => repository.listTickets()],
  ["listTicketRequests", () => repository.listTicketRequests()],
  ["listUserPayments", () => repository.listUserPayments()],
  ["listBookings", () => repository.listBookings()],
  ["getActiveOrder", () => repository.getActiveOrder()],
  ["getCurrentUser", () => repository.getCurrentUser()],
  ["listMyKitchens", () => repository.listMyKitchens()],
  ["listKitchen", () => repository.listKitchen("business")],
  ["listBusinesses", () => repository.listBusinesses()],
  ["listMyEvents", () => repository.listMyEvents()],
  ["listEventsForBusiness", () => repository.listEventsForBusiness("business")],
  ["listIncomingOrders", () => repository.listIncomingOrders("kitchen")],
  ["listIncomingTickets", () => repository.listIncomingTickets(["event"])],
  ["listCustomers", () => repository.listCustomers("business", "restaurant")],
  ["listDeliveries", () => repository.listDeliveries()],
  ["listPastDeliveries", () => repository.listPastDeliveries()],
  ["getDelivery", () => repository.getDelivery("id")],
  ["listActivePromoBanners", () => repository.listActivePromoBanners()],
];

describe("repository reads", () => {
  it.each(reads)("%s fails loudly without a database", async (_name, read) => {
    await expect(read()).rejects.toThrow("Database is not configured");
  });
});

const ownedDish =
  "https://res.cloudinary.com/flash-test/image/upload/v123/flash/seller-1/dish/jollof.webp";
const ownedCover =
  "https://res.cloudinary.com/flash-test/image/upload/v123/flash/seller-1/cover/kitchen.webp";
const ownedPoster =
  "https://res.cloudinary.com/flash-test/image/upload/v123/flash/seller-1/poster/festival.webp";

function eventRow(overrides: Partial<EventRow> = {}): EventRow & { tiers: [] } {
  return {
    id: "evt-1",
    slug: "night-market",
    title: "Night Market",
    subtitle: "Food and music",
    description: "An evening market.",
    venue: "Trade Fair Centre",
    neighbourhood: "Cantonments",
    city: "Accra",
    distance_km: 4,
    event_date: "2027-02-13",
    start_time: "18:00:00",
    end_time: "23:00:00",
    image_src: "/assets/images/event-night-market.jpg",
    image_alt: "Stock festival poster",
    categories: ["music"],
    featured: false,
    trending: false,
    live: false,
    price_from: 50,
    going: 20,
    capacity: 100,
    owner_user_id: "seller-1",
    business_id: "biz-1",
    discount_percent: 0,
    tiers: [],
    ...overrides,
  };
}

function menuItemRow(overrides: Partial<MenuItemRow> = {}) {
  return {
    id: "mi-1",
    restaurant_id: "rst-1",
    name: "Jollof",
    description: "Smoky party jollof.",
    tagline: "",
    price: 45,
    image_src: "/assets/images/dish-jollof.jpg",
    image_alt: "Stock jollof",
    popular: true,
    vegetarian: false,
    tags: [],
    discount_percent: 0,
    discount_starts_at: null,
    discount_ends_at: null,
    sizes: [],
    toppings: [],
    ...overrides,
  };
}

function restaurantRow(
  overrides: Partial<RestaurantRow> = {},
  menu = [menuItemRow()],
) {
  return {
    id: "rst-1",
    slug: "auntie-muni",
    name: "Auntie Muni",
    tagline: "Home cooking",
    cuisine: "ghanaian",
    neighbourhood: "Osu",
    city: "Accra",
    rating: 4.8,
    rating_count: 120,
    delivery_fee: 8,
    eta_minutes: 28,
    distance_km: 2.1,
    badge: null,
    discount_percent: 0,
    owner_user_id: "seller-1",
    business_id: "biz-1",
    image_src: "/assets/images/restaurant-cover.jpg",
    image_alt: "Stock restaurant cover",
    menu,
    ...overrides,
  };
}

describe("repository seller image normalization", () => {
  it("shows the neutral event placeholder for a stock poster", () => {
    const event = repository.toEvent(eventRow());

    expect(event.image).toEqual({
      src: SELLER_IMAGE_PLACEHOLDER_SRC,
      alt: "No event poster uploaded yet",
    });
  });

  it("keeps an owned event poster and fills a missing alt", () => {
    const event = repository.toEvent(
      eventRow({ image_src: ownedPoster, image_alt: "" }),
    );

    expect(event.image).toEqual({ src: ownedPoster, alt: "Event poster" });
  });

  it("normalizes the restaurant cover and each dish independently", () => {
    const restaurant = repository.toRestaurant(
      restaurantRow(
        { image_src: ownedCover, image_alt: "Our kitchen" },
        [
          menuItemRow({
            id: "mi-owned",
            image_src: ownedDish,
            image_alt: "Jollof with grilled chicken",
          }),
          menuItemRow({ id: "mi-stock" }),
        ],
      ),
    );

    expect(restaurant.image).toEqual({ src: ownedCover, alt: "Our kitchen" });
    expect(restaurant.menu[0]?.image).toEqual({
      src: ownedDish,
      alt: "Jollof with grilled chicken",
    });
    expect(restaurant.menu[1]?.image).toEqual({
      src: SELLER_IMAGE_PLACEHOLDER_SRC,
      alt: "No dish photo uploaded yet",
    });
  });

  it("shows the neutral kitchen placeholder for a stock cover", () => {
    const restaurant = repository.toRestaurant(restaurantRow());

    expect(restaurant.image).toEqual({
      src: SELLER_IMAGE_PLACEHOLDER_SRC,
      alt: "No kitchen photo uploaded yet",
    });
  });
});
