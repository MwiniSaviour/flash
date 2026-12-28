import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  client: null as unknown,
}));
const auth = vi.hoisted(() => ({ userId: null as string | null }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  getEnv: () => ({
    cloudinaryCloudName: "flash-test",
    cloudinaryFolder: "flash",
  }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => state.client,
}));
vi.mock("@/lib/auth/server", () => ({
  currentRole: async () => "customer",
  currentUserId: async () => auth.userId,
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

const businesses = [
  { id: "biz-events", user_id: "owner-1", kind: "events", status: "approved" },
  { id: "biz-restaurant", user_id: "owner-1", kind: "restaurant", status: "approved" },
  { id: "biz-pending", user_id: "owner-2", kind: "events", status: "pending" },
  { id: "biz-declined", user_id: "owner-3", kind: "restaurant", status: "declined" },
  {
    id: "biz-archived",
    user_id: "owner-4",
    kind: "events",
    status: "approved",
    archived_at: "2026-12-28T10:00:00.000Z",
  },
];

function eventRow(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    slug: id,
    title: id,
    subtitle: "",
    description: "",
    venue: "Venue",
    neighbourhood: "Osu",
    city: "Accra",
    distance_km: 1,
    event_date: "2099-01-01",
    start_time: "19:00:00",
    end_time: "22:00:00",
    image_src: "/assets/images/event-jazz.jpg",
    image_alt: "Poster",
    categories: ["Music"],
    featured: false,
    trending: false,
    live: false,
    price_from: 10,
    going: 0,
    capacity: 100,
    owner_user_id: null as string | null,
    business_id: null as string | null,
    seller_user_id: null as string | null,
    discount_percent: 0,
    closed_at: null as string | null,
    event_tiers: [],
    ...overrides,
  };
}

function restaurantRow(id: string, overrides: Record<string, unknown> = {}) {
  return {
    id,
    slug: id,
    name: id,
    tagline: "",
    cuisine: "Ghanaian",
    neighbourhood: "Osu",
    city: "Accra",
    rating: 0,
    rating_count: 0,
    delivery_fee: 0,
    eta_minutes: 30,
    distance_km: 1,
    badge: null,
    discount_percent: 0,
    owner_user_id: null as string | null,
    business_id: null as string | null,
    seller_user_id: null as string | null,
    image_src: "/assets/images/restaurant-cover.jpg",
    image_alt: "Cover",
    menu_items: [],
    ...overrides,
  };
}

function fakeCatalogClient(rows: { events?: unknown[]; restaurants?: unknown[] }) {
  return {
    from: (table: string) => {
      if (table === "businesses") {
        return {
          select: async () => ({ data: businesses, error: null }),
        };
      }

      if (table === "events") {
        const eventRows = rows.events ?? [];
        return {
          select: () => ({
            order: async () => ({ data: eventRows, error: null }),
            eq: (column: string, value: unknown) => {
              const filtered = eventRows.filter(
                (row) => (row as Record<string, unknown>)[column] === value,
              );
              return {
                maybeSingle: async () => ({ data: filtered[0] ?? null, error: null }),
              };
            },
          }),
        };
      }

      if (table === "restaurants") {
        return {
          select: () => ({
            order: async () => ({ data: rows.restaurants ?? [], error: null }),
          }),
        };
      }

      throw new Error(`Unexpected table ${table}`);
    },
  };
}

beforeEach(() => {
  state.client = null;
  auth.userId = null;
});

describe("public listing visibility", () => {
  it("publishes a listing linked to an approved matching business", () => {
    expect(
      repository.isPublicListing(
        { business_id: "biz-events", owner_user_id: "anyone" },
        businesses,
        "events",
      ),
    ).toBe(true);
    expect(
      repository.isPublicListing(
        { business_id: "biz-events", owner_user_id: "owner-1" },
        businesses,
        "restaurant",
      ),
    ).toBe(false);
  });

  it("hides a listing linked to a pending or declined business", () => {
    expect(
      repository.isPublicListing(
        { business_id: "biz-pending", owner_user_id: "owner-2" },
        businesses,
        "events",
      ),
    ).toBe(false);
    expect(
      repository.isPublicListing(
        { business_id: "biz-declined", owner_user_id: "owner-3" },
        businesses,
        "restaurant",
      ),
    ).toBe(false);
  });

  it("keeps legacy owner-scoped listings only when the owner is approved", () => {
    expect(
      repository.isPublicListing(
        { business_id: null, owner_user_id: "owner-1" },
        businesses,
        "events",
      ),
    ).toBe(true);
    expect(
      repository.isPublicListing(
        { business_id: null, owner_user_id: "owner-3" },
        businesses,
        "restaurant",
      ),
    ).toBe(false);
    expect(
      repository.isPublicListing(
        { business_id: null, owner_user_id: null },
        businesses,
        "events",
      ),
    ).toBe(true);
  });
});

describe("repository catalogue visibility", () => {
  it("returns every publicly eligible event regardless of city and hides unapproved ones", async () => {
    state.client = fakeCatalogClient({
      events: [
        eventRow("approved", { city: "Accra", business_id: "biz-events" }),
        eventRow("pending", { city: "Wa", business_id: "biz-pending" }),
        eventRow("owner-legacy", { city: "Wa", owner_user_id: "owner-1" }),
        eventRow("orphan-legacy", { city: "Tamale" }),
        eventRow("unapproved-owner", { city: "Accra", owner_user_id: "owner-3" }),
      ],
    });

    const events = await repository.listEvents();

    expect(events.map((event) => event.id)).toEqual([
      "approved",
      "owner-legacy",
      "orphan-legacy",
    ]);
    expect(events[0].city).toBe("Accra");
  });

  it("hides closed events from discovery and detail reads but keeps them for ticket passes", async () => {
    state.client = fakeCatalogClient({
      events: [
        eventRow("open", { business_id: "biz-events" }),
        eventRow("closed", {
          business_id: "biz-events",
          closed_at: "2026-12-20T10:00:00.000Z",
        }),
      ],
    });

    const events = await repository.listEvents();
    expect(events.map((event) => event.id)).toEqual(["open"]);
    expect(events[0].closedAt).toBeUndefined();

    expect(await repository.getEventBySlug("closed")).toBeUndefined();

    const passEvent = await repository.getEventById("closed");
    expect(passEvent?.id).toBe("closed");
    expect(passEvent?.closedAt).toBe("2026-12-20T10:00:00.000Z");
  });

  it("hides archived businesses from discovery but keeps their events resolvable for passes", async () => {
    state.client = fakeCatalogClient({
      events: [
        eventRow("active", { business_id: "biz-events" }),
        eventRow("archived", { business_id: "biz-archived" }),
      ],
    });

    const events = await repository.listEvents();
    expect(events.map((event) => event.id)).toEqual(["active"]);
    expect(await repository.getEventBySlug("archived")).toBeUndefined();

    const passEvent = await repository.getEventById("archived");
    expect(passEvent?.id).toBe("archived");
  });

  it("keeps closed events in the customer's ticket history", async () => {
    const rows = [
      eventRow("closed", {
        business_id: "biz-events",
        closed_at: "2026-12-20T10:00:00.000Z",
      }),
      eventRow("open", { business_id: "biz-events" }),
      eventRow("not-purchased", { business_id: "biz-events" }),
    ];
    const ticketQuery = vi.fn(async () => ({
      data: [{ event_id: "closed" }, { event_id: "open" }],
      error: null,
    }));
    state.client = {
      from: (table: string) => {
        if (table === "tickets") {
          return {
            select: () => ({ eq: ticketQuery }),
          };
        }
        if (table === "events") {
          return {
            select: () => ({
              in: (_column: string, ids: string[]) => ({
                order: async () => ({
                  data: rows.filter((row) => ids.includes(row.id)),
                  error: null,
                }),
              }),
            }),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      },
    };
    auth.userId = "user-1";

    const events = await repository.listPurchasedEvents();

    expect(ticketQuery).toHaveBeenCalledWith("user_id", "user-1");
    expect(events.map((event) => event.id)).toEqual(["closed", "open"]);
    expect(events[0].closedAt).toBe("2026-12-20T10:00:00.000Z");
  });

  it("hides archived businesses from the owner's active lists and ownership gates", async () => {
    auth.userId = "owner-1";
    state.client = {
      from: (table: string) => {
        if (table !== "businesses") throw new Error(`Unexpected table ${table}`);
        return {
          select: () => ({
            eq: () => ({
              order: async () => ({
                data: [
                  {
                    id: "biz-active",
                    user_id: "owner-1",
                    kind: "restaurant",
                    name: "Active",
                    email: "",
                    phone: "",
                    neighbourhood: "Osu",
                    city: "Accra",
                    about: "",
                    status: "approved",
                    settlement_bank: null,
                    settlement_account: null,
                    settlement_type: null,
                    transfer_recipient_code: null,
                    settlement_verified: null,
                    created_at: "2026-12-01T00:00:00.000Z",
                    decided_at: null,
                    archived_at: null,
                  },
                  {
                    id: "biz-retired",
                    user_id: "owner-1",
                    kind: "restaurant",
                    name: "Retired",
                    email: "",
                    phone: "",
                    neighbourhood: "Osu",
                    city: "Accra",
                    about: "",
                    status: "approved",
                    settlement_bank: null,
                    settlement_account: null,
                    settlement_type: null,
                    transfer_recipient_code: null,
                    settlement_verified: null,
                    created_at: "2026-12-01T00:00:00.000Z",
                    decided_at: null,
                    archived_at: "2026-12-28T10:00:00.000Z",
                  },
                ],
                error: null,
              }),
            }),
          }),
        };
      },
    };

    const businesses = await repository.listBusinesses();
    expect(businesses.map((business) => business.id)).toEqual(["biz-active"]);
    expect(await repository.getOwnedBusiness("biz-retired", "restaurant")).toBeUndefined();
  });

  it("returns every publicly eligible kitchen regardless of city and hides unapproved ones", async () => {
    state.client = fakeCatalogClient({
      restaurants: [
        restaurantRow("approved", { city: "Accra", business_id: "biz-restaurant" }),
        restaurantRow("pending", { city: "Wa", business_id: "biz-pending" }),
        restaurantRow("owner-legacy", { city: "Wa", owner_user_id: "owner-1" }),
        restaurantRow("declined-owner", { city: "Accra", owner_user_id: "owner-3" }),
      ],
    });

    const restaurants = await repository.listRestaurants();

    expect(restaurants.map((restaurant) => restaurant.id)).toEqual([
      "approved",
      "owner-legacy",
    ]);
    expect(restaurants[0].city).toBe("Accra");
  });
});
