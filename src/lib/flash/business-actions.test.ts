import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  client: null as unknown,
  sellerInputs: [] as unknown[],
  writes: [] as string[],
  sellerError: null as Error | null,
  roleGrants: [] as string[],
  roleError: null as Error | null,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => state.client }));
vi.mock("@/lib/auth/server", () => ({
  currentUserId: async () => "user-1",
  currentClerkIdentity: async () => null,
  grantBusinessOwnerRole: async (userId: string) => {
    state.roleGrants.push(userId);
    if (state.roleError) throw state.roleError;
  },
}));
vi.mock("./repository", () => ({
  getOwnedBusiness: async (id: string, kind: string) => ({
    id,
    kind,
    status: "approved",
  }),
  getApprovedBusiness: async (kind: string) => ({ id: "biz-1", kind, status: "approved" }),
}));
vi.mock("./profile", () => ({
  ensureProfile: async () => ({ name: "Ama Mensah", email: "ama@example.test" }),
}));
vi.mock("./sellers", () => ({
  upsertSeller: async (input: unknown) => {
    state.sellerInputs.push(input);
    state.writes.push("sellers");
    if (state.sellerError) throw state.sellerError;
  },
}));
vi.mock("@/lib/media/cloudinary", () => ({ destroyImage: async () => {} }));
vi.mock("@/lib/payments/paystack", () => ({
  listPaystackBanks: async () => ({ banks: [], momo: [] }),
  createTransferRecipient: async () => ({ ok: true, recipientCode: "REC-1" }),
}));
vi.mock("@/lib/payments/service", () => ({
  startCommissionCheckout: async () => ({ ok: true, checkoutUrl: null }),
}));

import * as actions from "./business-actions";

const writes: [string, () => Promise<unknown>][] = [
  [
    "applyForBusiness",
    () =>
      actions.applyForBusiness({
        kind: "restaurant",
        name: "Kitchen",
        phone: "",
        neighbourhood: "",
        about: "",
        acceptedTerms: true,
        declaration: true,
      }),
  ],
  [
    "publishMenuItem",
    () =>
      actions.publishMenuItem({
        restaurantId: "rst-1",
        businessId: "biz-1",
        name: "Dish",
        description: "",
        price: 10,
      }),
  ],
  ["setMenuItemPrice", () => actions.setMenuItemPrice({ menuItemId: "mi-1", price: 10 })],
  [
    "setRestaurantDiscount",
    () => actions.setRestaurantDiscount({ restaurantId: "rst-1", percent: 10 }),
  ],
  [
    "publishEvent",
    () =>
      actions.publishEvent({
        businessId: "biz-1",
        title: "Show",
        venue: "Venue",
        neighbourhood: "",
        date: "2026-12-01",
        startTime: "19:00",
        endTime: "22:00",
        tierName: "General Admission",
        price: 10,
        capacity: 100,
      }),
  ],
  ["setTierPrice", () => actions.setTierPrice({ tierId: "tier-1", price: 10 })],
  ["setEventDiscount", () => actions.setEventDiscount({ eventId: "evt-1", percent: 10 })],
  ["confirmOrder", () => actions.confirmOrder({ orderId: "ord-1" })],
  ["completeOrder", () => actions.completeOrder({ orderId: "ord-1" })],
  ["confirmTicket", () => actions.confirmTicket({ ticketId: "tkt-1" })],
  [
    "createMenuItem",
    () =>
      actions.createMenuItem({
        businessId: "biz-1",
        restaurantId: "rst-1",
        name: "Dish",
        description: "",
        tags: "",
        price: 10,
      }),
  ],
  [
    "updateMenuItem",
    () =>
      actions.updateMenuItem({
        businessId: "biz-1",
        menuItemId: "mi-1",
        name: "Dish",
        description: "",
        tags: "",
        price: 10,
      }),
  ],
  ["deleteMenuItem", () => actions.deleteMenuItem({ businessId: "biz-1", menuItemId: "mi-1" })],
  [
    "updateEvent",
    () =>
      actions.updateEvent({
        businessId: "biz-1",
        eventId: "evt-1",
        title: "Show",
        venue: "Venue",
        neighbourhood: "",
        date: "2026-12-01",
        startTime: "19:00",
        endTime: "22:00",
      }),
  ],
  ["closeEvent", () => actions.closeEvent({ businessId: "biz-1", eventId: "evt-1" })],
  [
    "updateTicketTier",
    () =>
      actions.updateTicketTier({
        businessId: "biz-1",
        tierId: "tier-1",
        name: "General Admission",
        price: 10,
        available: 100,
      }),
  ],
  [
    "deleteTicketTier",
    () => actions.deleteTicketTier({ businessId: "biz-1", tierId: "tier-1" }),
  ],
  [
    "saveSettlementDetails",
    () =>
      actions.saveSettlementDetails({
        businessId: "biz-1",
        bankCode: "ACC",
        accountNumber: "0123456789",
        type: "mobile_money",
        accountName: "Owner",
      }),
  ],
  [
    "decideTicketRequest",
    () => actions.decideTicketRequest({ requestId: "req-1", status: "fulfilled" }),
  ],
  ["payCommission", () => actions.payCommission({ paymentId: "pay-1", businessId: "biz-1" })],
];

type QueryChain = {
  eq: () => QueryChain;
  in: () => QueryChain;
  maybeSingle: () => Promise<{ data: null; error: null }>;
};

function fakeApplyClient(restaurantError: Error | null = null) {
  const inserted: { table: string; payload: Record<string, unknown> }[] = [];
  const client = {
    from: (table: string) => ({
      select: (): QueryChain => {
        const chain: QueryChain = {
          eq: () => chain,
          in: () => chain,
          maybeSingle: async () => ({ data: null, error: null }),
        };
        return chain;
      },
      insert: async (payload: Record<string, unknown>) => {
        state.writes.push(table);
        inserted.push({ table, payload });
        return { error: table === "restaurants" && restaurantError ? restaurantError : null };
      },
      update: (payload: Record<string, unknown>) => ({
        eq: async () => {
          state.writes.push(table);
          inserted.push({ table, payload });
          return { error: null };
        },
      }),
      delete: () => ({
        eq: async () => ({ error: null }),
      }),
    }),
  };
  return { client, inserted };
}

const application = {
  kind: "restaurant" as const,
  name: "Ama's Kitchen",
  phone: "024 000 0000",
  neighbourhood: "Wa",
  about: "Home cooking",
  acceptedTerms: true,
  declaration: true,
};

describe("business actions", () => {
  beforeEach(() => {
    state.client = null;
    state.sellerInputs = [];
    state.writes = [];
    state.sellerError = null;
    state.roleGrants = [];
    state.roleError = null;
  });

  it.each(writes)("%s fails loudly without a database", async (_name, write) => {
    await expect(write()).rejects.toThrow("Database is not configured");
  });
});

describe("applyForBusiness", () => {
  beforeEach(() => {
    state.client = null;
    state.sellerInputs = [];
    state.writes = [];
    state.sellerError = null;
    state.roleGrants = [];
    state.roleError = null;
  });

  it("registers the applicant as a seller before creating the kitchen", async () => {
    const { client, inserted } = fakeApplyClient();
    state.client = client;

    const result = await actions.applyForBusiness(application);

    expect(result).toEqual({
      ok: true,
      data: { id: expect.stringMatching(/^biz_/), status: "pending" },
    });
    expect(state.sellerInputs).toEqual([
      {
        clerkUserId: "user-1",
        displayName: "Ama Mensah",
        email: "ama@example.test",
      },
    ]);
    expect(state.writes).toEqual(["sellers", "businesses", "restaurants", "profiles"]);
    expect(state.roleGrants).toEqual(["user-1"]);

    const kitchen = inserted.find((row) => row.table === "restaurants")?.payload;
    expect(kitchen?.owner_user_id).toBe("user-1");
    expect(kitchen?.seller_user_id).toBe("user-1");

    const mirroredProfile = inserted.find((row) => row.table === "profiles")?.payload;
    expect(mirroredProfile?.role).toBe("business");
  });

  it("still returns the application when Clerk cannot refresh the role yet", async () => {
    const { client } = fakeApplyClient();
    state.client = client;
    state.roleError = new Error("clerk unavailable");

    const result = await actions.applyForBusiness(application);

    expect(result).toEqual({
      ok: true,
      data: { id: expect.stringMatching(/^biz_/), status: "pending" },
    });
    expect(state.roleGrants).toEqual(["user-1"]);
  });

  it("stops before writing a business when the seller row cannot be saved", async () => {
    const { client, inserted } = fakeApplyClient();
    state.client = client;
    state.sellerError = new Error("seller write failed");

    const result = await actions.applyForBusiness(application);

    expect(result).toEqual({
      ok: false,
      error: "We could not send your application. Try again.",
    });
    expect(inserted).toEqual([]);
  });
});
