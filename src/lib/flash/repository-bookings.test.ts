import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  tickets: [] as unknown[],
  orders: [] as unknown[],
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  getEnv: () => ({
    cloudinaryCloudName: "flash-test",
    cloudinaryFolder: "flash",
  }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from(table: string) {
      const rows = table === "tickets" ? state.tickets : table === "orders" ? state.orders : [];
      return {
        select: () => ({
          eq: async () => ({ data: rows, error: null }),
        }),
      };
    },
  }),
}));
vi.mock("@/lib/auth/server", () => ({
  currentRole: async () => "customer",
  currentUserId: async () => "user-1",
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

import * as repository from "./repository";

const ticket = {
  id: "ticket-1",
  user_id: "user-1",
  event_id: "evt-1",
  tier_id: null,
  tier_name: "General",
  quantity: 2,
  status: "confirmed",
  reference: "TKT-1",
  purchased_at: "2026-12-20T18:00:00.000Z",
  unit_price_pesewas: 5000,
  events: null,
  event_tiers: null,
};

const order = {
  id: "order-1",
  user_id: "user-1",
  restaurant_id: "rst-1",
  rider_id: null,
  number: "ORD-1",
  fulfilment: "delivery",
  status: "pending",
  subtotal: 40,
  discount: 0,
  delivery_fee: 5,
  address: "12 Oxford Street",
  eta_minutes: 30,
  reference: "ORD-1",
  placed_at: "2026-12-21T18:00:00.000Z",
  order_lines: [
    {
      id: "line-1",
      order_id: "order-1",
      menu_item_id: null,
      name: "Jollof",
      size: "",
      toppings: [],
      quantity: 1,
      price: 40,
    },
  ],
  restaurants: null,
  drivers: null,
};

beforeEach(() => {
  state.tickets = [];
  state.orders = [];
});

describe("listBookings seller image normalization", () => {
  it("shows the neutral event placeholder when a ticket's event is missing", async () => {
    state.tickets = [ticket];

    const [booking] = await repository.listBookings();

    expect(booking?.kind).toBe("ticket");
    expect(booking?.image).toEqual({
      src: SELLER_IMAGE_PLACEHOLDER_SRC,
      alt: "No event poster uploaded yet",
    });
  });

  it("shows the neutral kitchen placeholder when an order's restaurant is missing", async () => {
    state.orders = [order];

    const [booking] = await repository.listBookings();

    expect(booking?.kind).toBe("order");
    expect(booking?.image).toEqual({
      src: SELLER_IMAGE_PLACEHOLDER_SRC,
      alt: "No kitchen photo uploaded yet",
    });
  });
});
