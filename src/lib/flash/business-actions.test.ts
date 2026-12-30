import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  client: null as unknown,
  sellerInputs: [] as unknown[],
  writes: [] as string[],
  sellerError: null as Error | null,
  roleGrants: [] as string[],
  roleError: null as Error | null,
  gateCalls: [] as string[],
  missingBusiness: false,
  recipientInputs: [] as unknown[],
  recipientResult: null as { ok: true; recipientCode: string } | { ok: false; message?: string } | null,
  updateWrites: [] as { table: string; payload: Record<string, unknown> }[],
  updateError: null as Error | null,
  rpcCalls: [] as { name: string; args: Record<string, unknown> }[],
  commissionCalls: [] as { paymentId: string; email: string }[],
  rpcResult: null as unknown,
  rpcError: null as { message: string } | null,
  imageCommits: [] as {
    newPublicId: string | null;
    uploadedPublicId?: string | null;
    previousPublicId?: string | null;
  }[],
  notifications: [] as { name: string; args: Record<string, unknown> }[],
  notificationError: null as Error | null,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/env", () => ({
  getEnv: () => ({
    cloudinaryCloudName: "flash-test",
    cloudinaryFolder: "flash",
  }),
}));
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
  getOwnedBusiness: async (id: string, kind: string) => {
    state.gateCalls.push(kind);
    if (state.missingBusiness) return null;
    return { id, kind, status: "approved", name: "Ama's Kitchen" };
  },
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
vi.mock("@/lib/media/cloudinary", () => ({
  destroyImage: async () => {},
  commitImageWrite: async ({
    write,
    ...input
  }: {
    write: () => Promise<unknown>;
    newPublicId: string | null;
    uploadedPublicId?: string | null;
    previousPublicId?: string | null;
  }) => {
    state.imageCommits.push(input);
    return write();
  },
}));
vi.mock("@/lib/payments/paystack", () => ({
  listPaystackBanks: async () => ({ banks: [], momo: [] }),
  newReference: () => "SD-TEST-REF",
  paystackConfigured: () => true,
  requestTransfer: vi.fn(async () => ({ ok: true, transferCode: "TRF-1", status: "success" })),
  createTransferRecipient: async (input: unknown) => {
    state.recipientInputs.push(input);
    return state.recipientResult ?? { ok: true, recipientCode: "REC-1" };
  },
}));
vi.mock("@/lib/payments/service", () => ({
  startCommissionCheckout: async (input: { paymentId: string; email: string }) => {
    state.commissionCalls.push(input);
    return { ok: true, checkoutUrl: null };
  },
}));
vi.mock("@/lib/notifications/service", () => {
  const record = (name: string) => async (args: Record<string, unknown>) => {
    state.notifications.push({ name, args });
    if (state.notificationError) throw state.notificationError;
  };
  return {
    notifyCompletion: record("notifyCompletion"),
    notifyOrderUpdate: record("notifyOrderUpdate"),
  };
});

import * as actions from "./business-actions";

const DISH = "https://res.cloudinary.com/flash-test/image/upload/flash/user-1/dish/dish.webp";
const POSTER = "https://res.cloudinary.com/flash-test/image/upload/flash/user-1/poster/poster.webp";
const SHARED_DISH =
  "https://res.cloudinary.com/flash-test/image/upload/flash/products/t1odx4ljlmz5kzpve4cx.webp";
const SHARED_POSTER =
  "https://res.cloudinary.com/flash-test/image/upload/flash/products/event-jazz.webp";

const writes: [string, () => Promise<unknown>][] = [
  [
    "applyForBusiness",
    () =>
      actions.applyForBusiness({
        kind: "restaurant",
        name: "Kitchen",
        phone: "",
        neighbourhood: "",
        city: "Accra",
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
        imageSrc: DISH,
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
        subtitle: "A night of live music",
        venue: "Venue",
        neighbourhood: "Osu",
        city: "Accra",
        date: "2026-12-01",
        startTime: "19:00",
        endTime: "22:00",
        categories: ["Live Show"],
        tiers: [{ type: "General Admission", price: 10, available: 100 }],
        imageSrc: POSTER,
      }),
  ],
  ["setTierPrice", () => actions.setTierPrice({ tierId: "tier-1", price: 10 })],
  ["setEventDiscount", () => actions.setEventDiscount({ eventId: "evt-1", percent: 10 })],
  ["confirmOrder", () => actions.confirmOrder({ orderId: "ord-1" })],
  ["markOrderOnTheWay", () => actions.markOrderOnTheWay({ orderId: "ord-1" })],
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
        imageSrc: DISH,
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
        neighbourhood: "Osu",
        city: "Accra",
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
        kind: "restaurant",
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
  [
    "archiveBusinesses",
    () =>
      actions.archiveBusinesses({
        businessIds: ["biz-1"],
        confirm: true,
      }),
  ],
  [
    "withdrawSellerBalance",
    () =>
      actions.withdrawSellerBalance({
        kind: "restaurant",
        businessId: "biz-1",
        expectedAmountPesewas: 500,
      }),
  ],
];

type QueryChain = {
  eq: () => QueryChain;
  in: () => QueryChain;
  is: () => QueryChain;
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
          is: () => chain,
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
  neighbourhood: "Osu",
  city: "Accra",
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
    expect(kitchen?.neighbourhood).toBe("Osu");
    expect(kitchen?.city).toBe("Accra");
    expect(kitchen?.image_src).toBe("");
    expect(kitchen?.image_alt).toBe("");

    const business = inserted.find((row) => row.table === "businesses")?.payload;
    expect(business?.neighbourhood).toBe("Osu");
    expect(business?.city).toBe("Accra");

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

  it("requires a city before writing an application", async () => {
    const { client, inserted } = fakeApplyClient();
    state.client = client;

    const result = await actions.applyForBusiness({ ...application, city: "  " });

    expect(result).toEqual({ ok: false, error: "Tell customers which city this is in." });
    expect(inserted).toEqual([]);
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

describe("archiveBusinesses", () => {
  beforeEach(() => {
    state.client = null;
    state.rpcCalls = [];
    state.rpcResult = null;
    state.rpcError = null;
  });

  function rpcClient() {
    return {
      rpc: async (name: string, args: Record<string, unknown>) => {
        state.rpcCalls.push({ name, args });
        return { data: state.rpcResult, error: state.rpcError };
      },
    };
  }

  it("requires explicit confirmation before touching the database", async () => {
    state.client = rpcClient();

    const result = await actions.archiveBusinesses({
      businessIds: ["biz-1"],
      confirm: false,
    });

    expect(result).toEqual({
      ok: false,
      error: "Confirm that you want to delete this business.",
    });
    expect(state.rpcCalls).toEqual([]);
  });

  it("archives deduplicated owned businesses through one atomic RPC", async () => {
    state.client = rpcClient();
    state.rpcResult = { archivedIds: ["biz-1", "biz-2"], remaining: 0 };

    const result = await actions.archiveBusinesses({
      businessIds: ["biz-1", "biz-2", "biz-1", " "],
      confirm: true,
    });

    expect(result).toEqual({
      ok: true,
      data: { archivedIds: ["biz-1", "biz-2"], remaining: 0 },
    });
    expect(state.rpcCalls).toEqual([
      {
        name: "archive_businesses",
        args: { p_business_ids: ["biz-1", "biz-2"], p_owner_user_id: "user-1" },
      },
    ]);
  });

  it("surfaces an ownership failure without claiming success", async () => {
    state.client = rpcClient();
    state.rpcError = { message: "That business is not yours to manage." };

    const result = await actions.archiveBusinesses({
      businessIds: ["biz-other"],
      confirm: true,
    });

    expect(result).toEqual({
      ok: false,
      error: "That business is not yours to manage.",
    });
  });
});

describe("saveSettlementDetails", () => {
  const input = {
    kind: "events" as const,
    businessId: "biz-1",
    bankCode: " MTN ",
    accountNumber: "024 123 4567",
    type: "mobile_money" as const,
    accountName: "Ama Mensah",
  };

  beforeEach(() => {
    state.client = null;
    state.gateCalls = [];
    state.missingBusiness = false;
    state.recipientInputs = [];
    state.recipientResult = null;
    state.updateWrites = [];
    state.updateError = null;
  });

  it("checks only the caller's console kind and returns only a masked summary", async () => {
    state.client = fakeSettlementClient();

    const result = await actions.saveSettlementDetails(input);

    expect(state.gateCalls).toEqual(["events"]);
    expect(result).toEqual({
      ok: true,
      data: {
        settlement: {
          configured: true,
          verified: true,
          type: "mobile_money",
          bankCode: "MTN",
          accountLast4: "4567",
        },
      },
    });
    expect(JSON.stringify(result)).not.toContain("0241234567");
    expect(JSON.stringify(result)).not.toContain("REC-1");
    expect(state.recipientInputs).toEqual([
      {
        type: "mobile_money",
        name: "Ama Mensah",
        accountNumber: "0241234567",
        bankCode: "MTN",
      },
    ]);
    expect(state.updateWrites).toEqual([
      {
        table: "businesses",
        payload: {
          settlement_bank: "MTN",
          settlement_account: "4567",
          settlement_type: "mobile_money",
          transfer_recipient_code: "REC-1",
          settlement_verified: true,
        },
      },
    ]);
  });

  it("rejects a business outside the requested console without falling back", async () => {
    state.client = fakeSettlementClient();
    state.missingBusiness = true;

    const result = await actions.saveSettlementDetails(input);

    expect(result).toEqual({ ok: false, error: "That business is not yours to manage." });
    expect(state.gateCalls).toEqual(["events"]);
    expect(state.recipientInputs).toEqual([]);
    expect(state.updateWrites).toEqual([]);
  });

  it("rejects a bad account before calling the payment provider", async () => {
    state.client = fakeSettlementClient();

    const result = await actions.saveSettlementDetails({ ...input, accountNumber: "12345" });

    expect(result).toEqual({
      ok: false,
      error: "Choose a provider and enter a valid account number.",
    });
    expect(state.recipientInputs).toEqual([]);
    expect(state.updateWrites).toEqual([]);
  });

  it("rejects an unsupported account type before calling the payment provider", async () => {
    state.client = fakeSettlementClient();

    const result = await actions.saveSettlementDetails({
      ...input,
      type: "card" as never,
    });

    expect(result).toEqual({
      ok: false,
      error: "Choose Mobile Money or a bank account.",
    });
    expect(state.recipientInputs).toEqual([]);
    expect(state.updateWrites).toEqual([]);
  });

  it("returns the provider error and writes nothing when recipient creation fails", async () => {
    state.client = fakeSettlementClient();
    state.recipientResult = { ok: false, message: "Account name does not match." };

    const result = await actions.saveSettlementDetails(input);

    expect(result).toEqual({ ok: false, error: "Account name does not match." });
    expect(state.updateWrites).toEqual([]);
  });

  it("returns a save error without claiming the settlement is configured", async () => {
    state.client = fakeSettlementClient();
    state.updateError = new Error("write failed");

    const result = await actions.saveSettlementDetails(input);

    expect(result).toEqual({
      ok: false,
      error: "We could not save those payment details.",
    });
  });
});

describe("seller image rules on catalog writes", () => {
  beforeEach(() => {
    state.client = null;
    state.writes = [];
    state.imageCommits = [];
  });

  it("requires an owned upload when publishing a dish", async () => {
    const result = await actions.publishMenuItem({
      restaurantId: "rst-1",
      businessId: "biz-1",
      name: "Dish",
      description: "",
      price: 10,
    });

    expect(result).toEqual({ ok: false, error: "Upload a photo before saving." });
  });

  it("rejects a catalogue default when publishing a dish", async () => {
    const result = await actions.publishMenuItem({
      restaurantId: "rst-1",
      businessId: "biz-1",
      name: "Dish",
      description: "",
      price: 10,
      imageSrc: "/assets/images/dish-fried-rice.jpg",
    });

    expect(result).toEqual({ ok: false, error: "Upload a photo before saving." });
  });

  it("requires an owned upload when adding a dish", async () => {
    const result = await actions.createMenuItem({
      businessId: "biz-1",
      restaurantId: "rst-1",
      name: "Dish",
      description: "",
      tags: "",
      price: 10,
    });

    expect(result).toEqual({ ok: false, error: "Upload a photo before saving." });
  });

  it("requires a city when publishing an event", async () => {
    const result = await actions.publishEvent({
      businessId: "biz-1",
      title: "Show",
      venue: "Venue",
      neighbourhood: "Osu",
      city: "",
      date: "2026-12-01",
      startTime: "19:00",
      endTime: "22:00",
      categories: ["Live Show"],
      tiers: [{ type: "General Admission", price: 10, available: 100 }],
      imageSrc: POSTER,
    });

    expect(result).toEqual({ ok: false, error: "Tell customers which city this is in." });
  });

  it("requires an owned upload when publishing an event", async () => {
    const result = await actions.publishEvent({
      businessId: "biz-1",
      title: "Show",
      venue: "Venue",
      neighbourhood: "Osu",
      city: "Accra",
      date: "2026-12-01",
      startTime: "19:00",
      endTime: "22:00",
      categories: ["Live Show"],
      tiers: [{ type: "General Admission", price: 10, available: 100 }],
      imageSrc: "/assets/images/event-jazz.jpg",
    });

    expect(result).toEqual({ ok: false, error: "Upload a photo before saving." });
  });

  it("blocks editing a dish that still carries a legacy stock image", async () => {
    const { client, updates } = fakeEditClient({
      image_src: "/assets/images/dish-fried-rice.jpg",
      image_alt: "Fried rice",
      restaurants: {
        seller_user_id: "user-1",
        owner_user_id: "user-1",
        business_id: "biz-1",
        slug: "ama-kitchen",
      },
    });
    state.client = client;

    const result = await actions.updateMenuItem({
      businessId: "biz-1",
      menuItemId: "mi-1",
      name: "Dish",
      description: "",
      tags: "",
      price: 10,
    });

    expect(result).toEqual({ ok: false, error: "Upload a photo before saving." });
    expect(updates).toEqual([]);
  });

  it("lets a dish edit retain its owned upload", async () => {
    const { client, updates } = fakeEditClient({
      image_src: DISH,
      image_alt: "Jollof",
      restaurants: {
        seller_user_id: "user-1",
        owner_user_id: "user-1",
        business_id: "biz-1",
        slug: "ama-kitchen",
      },
    });
    state.client = client;

    const result = await actions.updateMenuItem({
      businessId: "biz-1",
      menuItemId: "mi-1",
      name: "Dish",
      description: "",
      tags: "",
      price: 10,
    });

    expect(result).toEqual({ ok: true, data: { id: "mi-1" } });
    expect(updates.find((u) => u.table === "menu_items")?.payload.image_src).toBe(DISH);
  });

  it("does not destroy a shared catalogue photo when a dish gets its first owned upload", async () => {
    const { client, updates } = fakeEditClient({
      image_src: SHARED_DISH,
      image_alt: "Jollof",
      restaurants: {
        seller_user_id: "user-1",
        owner_user_id: "user-1",
        business_id: "biz-1",
        slug: "ama-kitchen",
      },
    });
    state.client = client;

    const result = await actions.updateMenuItem({
      businessId: "biz-1",
      menuItemId: "mi-1",
      name: "Dish",
      description: "",
      tags: "",
      price: 10,
      imageSrc: DISH,
    });

    expect(result).toEqual({ ok: true, data: { id: "mi-1" } });
    expect(updates.find((u) => u.table === "menu_items")?.payload.image_src).toBe(DISH);
    expect(state.imageCommits.at(-1)?.previousPublicId).toBeNull();
  });

  it("blocks editing an event that still carries a legacy stock poster", async () => {
    const { client, updates } = fakeEditClient({
      image_src: "/assets/images/event-jazz.jpg",
      image_alt: "Jazz",
      seller_user_id: "user-1",
      owner_user_id: "user-1",
      business_id: "biz-1",
      slug: "jazz-night",
    });
    state.client = client;

    const result = await actions.updateEvent({
      businessId: "biz-1",
      eventId: "evt-1",
      title: "Show",
      venue: "Venue",
      neighbourhood: "Osu",
      city: "Accra",
      date: "2026-12-01",
      startTime: "19:00",
      endTime: "22:00",
    });

    expect(result).toEqual({ ok: false, error: "Upload a photo before saving." });
    expect(updates).toEqual([]);
  });

  it("saves the city when updating an event", async () => {
    const { client, updates } = fakeEditClient({
      id: "evt-1",
      image_src: POSTER,
      image_alt: "Poster",
      seller_user_id: "user-1",
      owner_user_id: "user-1",
      business_id: "biz-1",
      slug: "jazz-night",
    });
    state.client = client;

    const result = await actions.updateEvent({
      businessId: "biz-1",
      eventId: "evt-1",
      title: "Show",
      venue: "Venue",
      neighbourhood: "Osu",
      city: "Accra",
      date: "2026-12-01",
      startTime: "19:00",
      endTime: "22:00",
    });

    expect(result).toEqual({ ok: true, data: { id: "evt-1" } });
    expect(updates.find((u) => u.table === "events")?.payload).toMatchObject({
      neighbourhood: "Osu",
      city: "Accra",
    });
  });

  it("does not destroy a shared catalogue poster when an event gets its first owned upload", async () => {
    const { client, updates } = fakeEditClient({
      id: "evt-1",
      image_src: SHARED_POSTER,
      image_alt: "Poster",
      seller_user_id: "user-1",
      owner_user_id: "user-1",
      business_id: "biz-1",
      slug: "jazz-night",
    });
    state.client = client;

    const result = await actions.updateEvent({
      businessId: "biz-1",
      eventId: "evt-1",
      title: "Show",
      venue: "Venue",
      neighbourhood: "Osu",
      city: "Accra",
      date: "2026-12-01",
      startTime: "19:00",
      endTime: "22:00",
      imageSrc: POSTER,
    });

    expect(result).toEqual({ ok: true, data: { id: "evt-1" } });
    expect(updates.find((u) => u.table === "events")?.payload.image_src).toBe(POSTER);
    expect(state.imageCommits.at(-1)?.previousPublicId).toBeNull();
  });

  it("requires a city when updating an event", async () => {
    const { client, updates } = fakeEditClient({
      id: "evt-1",
      image_src: POSTER,
      image_alt: "Poster",
      seller_user_id: "user-1",
      owner_user_id: "user-1",
      business_id: "biz-1",
      slug: "jazz-night",
    });
    state.client = client;

    const result = await actions.updateEvent({
      businessId: "biz-1",
      eventId: "evt-1",
      title: "Show",
      venue: "Venue",
      neighbourhood: "Osu",
      city: "",
      date: "2026-12-01",
      startTime: "19:00",
      endTime: "22:00",
    });

    expect(result).toEqual({ ok: false, error: "Tell customers which city this is in." });
    expect(updates).toEqual([]);
  });
});

describe("event publishing rules", () => {
  const eventInput = {
    businessId: "biz-1",
    title: "Jazz Night",
    subtitle: "An evening of live jazz",
    venue: "Alliance Française",
    neighbourhood: "",
    city: "Accra",
    date: "2026-12-20",
    endDate: "2026-12-20",
    startTime: "19:00",
    endTime: "23:30",
    categories: ["Music", "Food & Drink"],
    tiers: [
      { type: "General Admission", price: 50, available: 100 },
      { type: "VIP / Premium", price: 120, available: 50 },
    ],
    imageSrc: POSTER,
    imageAlt: "Jazz poster",
  };

  beforeEach(() => {
    state.client = null;
    state.writes = [];
    state.gateCalls = [];
  });

  it("publishes the short description, selectable categories and multiple ticket tiers", async () => {
    const { client, inserted } = fakeApplyClient();
    state.client = client;

    const result = await actions.publishEvent(eventInput);

    expect(result).toMatchObject({ ok: true });
    const event = inserted.find((row) => row.table === "events")?.payload;
    expect(event).toMatchObject({
      title: "Jazz Night",
      subtitle: "An evening of live jazz",
      description: "An evening of live jazz",
      neighbourhood: "",
      event_date: "2026-12-20",
      end_date: "2026-12-20",
      start_time: "19:00",
      end_time: "23:30",
      categories: ["Music", "Food & Drink"],
      price_from: 50,
      capacity: 150,
    });

    const tiers = inserted.find((row) => row.table === "event_tiers")?.payload as unknown as Array<
      Record<string, unknown>
    >;
    expect(tiers).toHaveLength(2);
    expect(tiers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "General Admission",
          price: 50,
          available: 100,
          unlimited: false,
        }),
        expect.objectContaining({
          name: "VIP / Premium",
          price: 120,
          available: 50,
          unlimited: false,
        }),
      ]),
    );
  });

  it("publishes a multi-day event with an end date after the start date", async () => {
    const { client, inserted } = fakeApplyClient();
    state.client = client;

    const result = await actions.publishEvent({
      ...eventInput,
      date: "2026-12-20",
      endDate: "2026-12-22",
      startTime: "23:00",
      endTime: "02:00",
    });

    expect(result).toMatchObject({ ok: true });
    expect(inserted.find((row) => row.table === "events")?.payload).toMatchObject({
      event_date: "2026-12-20",
      end_date: "2026-12-22",
      start_time: "23:00",
      end_time: "02:00",
    });
  });

  it("stores a blank ticket count as an unlimited tier", async () => {
    const { client, inserted } = fakeApplyClient();
    state.client = client;

    const result = await actions.publishEvent({
      ...eventInput,
      tiers: [
        { type: "General Admission", price: 0, available: null },
        { type: "VIP / Premium", price: 120, available: 50 },
      ],
    });

    expect(result).toMatchObject({ ok: true });
    expect(inserted.find((row) => row.table === "events")?.payload).toMatchObject({
      price_from: 0,
      capacity: 50,
    });
    const tiers = inserted.find((row) => row.table === "event_tiers")?.payload as unknown as Array<
      Record<string, unknown>
    >;
    expect(tiers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "General Admission",
          available: 0,
          unlimited: true,
        }),
        expect.objectContaining({
          name: "VIP / Premium",
          available: 50,
          unlimited: false,
        }),
      ]),
    );
  });

  it("forces a Free entry ticket to zero even if a price was sent", async () => {
    const { client, inserted } = fakeApplyClient();
    state.client = client;

    const result = await actions.publishEvent({
      ...eventInput,
      tiers: [
        { type: "General Admission", price: 50, available: 100 },
        { type: "Free entry", price: 99, available: 20 },
      ],
    });

    expect(result).toMatchObject({ ok: true });
    const tiers = inserted.find((row) => row.table === "event_tiers")?.payload as unknown as Array<
      Record<string, unknown>
    >;
    expect(tiers[1]).toMatchObject({ name: "Free entry", price: 0, available: 20 });
  });

  it("requires a category, valid ticket types and an end after the start", async () => {
    expect(
      await actions.publishEvent({ ...eventInput, categories: [] }),
    ).toEqual({ ok: false, error: "Choose at least one category." });

    expect(
      await actions.publishEvent({ ...eventInput, categories: ["Not a category"] }),
    ).toEqual({ ok: false, error: "Choose a valid category." });

    expect(await actions.publishEvent({ ...eventInput, tiers: [] })).toEqual({
      ok: false,
      error: "Add at least one ticket type.",
    });

    expect(
      await actions.publishEvent({
        ...eventInput,
        tiers: [
          { type: "General Admission", price: 50, available: 100 },
          { type: "General Admission", price: 20, available: 20 },
        ],
      }),
    ).toEqual({ ok: false, error: "Each ticket type can only be added once." });

    expect(
      await actions.publishEvent({ ...eventInput, startTime: "23:00", endTime: "22:00" }),
    ).toEqual({ ok: false, error: "The end time must be after the start time." });

    expect(
      await actions.publishEvent({ ...eventInput, endDate: "2026-12-19" }),
    ).toEqual({ ok: false, error: "The end date cannot be before the start date." });

    expect(
      await actions.publishEvent({ ...eventInput, endDate: "not-a-date" }),
    ).toEqual({ ok: false, error: "Pick an end date and time." });

    expect(
      await actions.publishEvent({
        ...eventInput,
        tiers: [{ type: "General Admission", price: 50, available: -1 }],
      }),
    ).toEqual({ ok: false, error: "Set how many tickets are available for each type." });

    expect(state.writes).toEqual([]);
  });

  it("rolls back the event when its ticket tiers cannot be saved", async () => {
    const { client, inserted, deleted } = fakePublishClient(new Error("tier insert failed"));
    state.client = client;

    const result = await actions.publishEvent(eventInput);

    expect(result).toEqual({ ok: false, error: "We could not set that event's tickets." });
    expect(inserted.map((row) => row.table)).toEqual(["events", "event_tiers"]);
    expect(deleted).toEqual([
      { table: "events", column: "id", value: expect.stringMatching(/^evt_/) },
    ]);
  });

  it("saves the short description and categories when editing an event", async () => {
    const { client, updates } = fakeEditClient({
      id: "evt-1",
      image_src: POSTER,
      image_alt: "Poster",
      seller_user_id: "user-1",
      owner_user_id: "user-1",
      business_id: "biz-1",
      slug: "jazz-night",
    });
    state.client = client;

    const result = await actions.updateEvent({
      businessId: "biz-1",
      eventId: "evt-1",
      title: "Jazz Night",
      subtitle: "An evening of live jazz",
      venue: "Alliance Française",
      neighbourhood: "",
      city: "Accra",
      date: "2026-12-20",
      endDate: "2026-12-21",
      startTime: "19:00",
      endTime: "23:30",
      categories: ["Music", "Festival"],
    });

    expect(result).toEqual({ ok: true, data: { id: "evt-1" } });
    expect(updates.find((row) => row.table === "events")?.payload).toMatchObject({
      subtitle: "An evening of live jazz",
      categories: ["Music", "Festival"],
      neighbourhood: "",
      event_date: "2026-12-20",
      end_date: "2026-12-21",
    });
  });

  it("rejects clearing every category when editing an event", async () => {
    const { client, updates } = fakeEditClient({
      id: "evt-1",
      image_src: POSTER,
      image_alt: "Poster",
      seller_user_id: "user-1",
      owner_user_id: "user-1",
      business_id: "biz-1",
      slug: "jazz-night",
    });
    state.client = client;

    const result = await actions.updateEvent({
      businessId: "biz-1",
      eventId: "evt-1",
      title: "Jazz Night",
      venue: "Alliance Française",
      neighbourhood: "",
      city: "Accra",
      date: "2026-12-20",
      startTime: "19:00",
      endTime: "23:30",
      categories: [],
    });

    expect(result).toEqual({ ok: false, error: "Choose at least one category." });
    expect(updates).toEqual([]);
  });

  it("marks a closed event so it leaves public discovery without deleting its history", async () => {
    const { client, updates } = fakeEditClient({
      id: "evt-1",
      slug: "jazz-night",
      closed_at: null,
      seller_user_id: "user-1",
      owner_user_id: "user-1",
      business_id: "biz-1",
    });
    state.client = client;

    const before = Date.now();
    const result = await actions.closeEvent({ businessId: "biz-1", eventId: "evt-1" });

    expect(result).toEqual({ ok: true, data: { id: "evt-1" } });
    const patch = updates.find((row) => row.table === "events")?.payload;
    expect(patch).toMatchObject({ live: false, featured: false, trending: false });
    expect(new Date(String(patch?.closed_at)).getTime()).toBeGreaterThanOrEqual(before);
  });

  it("keeps an already closed event's close time when closed again", async () => {
    const closedAt = "2026-12-01T08:00:00.000Z";
    const { client, updates } = fakeEditClient({
      id: "evt-1",
      slug: "jazz-night",
      closed_at: closedAt,
      seller_user_id: "user-1",
      owner_user_id: "user-1",
      business_id: "biz-1",
    });
    state.client = client;

    const result = await actions.closeEvent({ businessId: "biz-1", eventId: "evt-1" });

    expect(result).toEqual({ ok: true, data: { id: "evt-1" } });
    expect(updates).toEqual([]);
  });
});

describe("ticket tier totals", () => {
  type TierFixture = {
    id: string;
    event_id: string;
    name: string;
    price: number;
    available: number;
    unlimited?: boolean;
    events?: Record<string, unknown>;
  };

  function fakeTierClient(initial: TierFixture[]) {
    const tiers = initial.map((tier) => ({ ...tier }));
    const updates: { table: string; payload: Record<string, unknown> }[] = [];
    const deletes: { table: string; id: unknown }[] = [];

    const client = {
      from: (table: string) => ({
        select: () => {
          let column = "";
          let value: unknown;
          const chain = {
            eq: (nextColumn: string, nextValue: unknown) => {
              column = nextColumn;
              value = nextValue;
              return chain;
            },
            maybeSingle: async () => {
              if (table !== "event_tiers" || column !== "id") {
                return { data: null, error: null };
              }
              const tier = tiers.find((entry) => entry.id === value) ?? null;
              return {
                data: tier
                  ? {
                      ...tier,
                      events: tier.events ?? {
                        seller_user_id: "user-1",
                        owner_user_id: "user-1",
                        business_id: "biz-1",
                      },
                    }
                  : null,
                error: null,
              };
            },
            then: (
              resolve: (value: { data: unknown; error: null }) => unknown,
              reject: (reason: unknown) => unknown,
            ) => {
              const rows =
                table === "event_tiers" && column === "event_id"
                  ? tiers
                      .filter((tier) => tier.event_id === value)
                      .map((tier) => ({
                        id: tier.id,
                        price: tier.price,
                        available: tier.available,
                        unlimited: Boolean(tier.unlimited),
                      }))
                  : [];
              return Promise.resolve({ data: rows, error: null }).then(resolve, reject);
            },
          };
          return chain;
        },
        update: (payload: Record<string, unknown>) => ({
          eq: async (column: string, value: unknown) => {
            updates.push({ table, payload });
            if (table === "event_tiers") {
              const tier = tiers.find((entry) => entry.id === value);
              if (tier) {
                if (typeof payload.name === "string") tier.name = payload.name;
                if (typeof payload.price === "number") tier.price = payload.price;
                if (typeof payload.available === "number") tier.available = payload.available;
                if (typeof payload.unlimited === "boolean") tier.unlimited = payload.unlimited;
              }
            }
            return { error: null };
          },
        }),
        delete: () => ({
          eq: async (column: string, value: unknown) => {
            if (column === "id") {
              deletes.push({ table, id: value });
              const index = tiers.findIndex((entry) => entry.id === value);
              if (index >= 0) tiers.splice(index, 1);
            }
            return { error: null };
          },
        }),
      }),
    };

    return { client, tiers, updates, deletes };
  }

  beforeEach(() => {
    state.client = null;
    state.writes = [];
    state.gateCalls = [];
  });

  it("recomputes the event's from-price after a single tier changes", async () => {
    const fake = fakeTierClient([
      { id: "tier-1", event_id: "evt-1", name: "General Admission", price: 50, available: 100 },
      { id: "tier-2", event_id: "evt-1", name: "VIP / Premium", price: 120, available: 50 },
    ]);
    state.client = fake.client;

    const result = await actions.setTierPrice({ tierId: "tier-2", price: 200 });

    expect(result).toEqual({ ok: true, data: { price: 200 } });
    expect(fake.updates).toContainEqual({
      table: "events",
      payload: { price_from: 50, capacity: 150 },
    });
  });

  it("recomputes price and capacity when a tier is edited", async () => {
    const fake = fakeTierClient([
      { id: "tier-1", event_id: "evt-1", name: "General Admission", price: 50, available: 100 },
      { id: "tier-2", event_id: "evt-1", name: "VIP / Premium", price: 120, available: 50 },
    ]);
    state.client = fake.client;

    const result = await actions.updateTicketTier({
      businessId: "biz-1",
      tierId: "tier-2",
      name: "VIP / Premium",
      price: 40,
      available: 25,
    });

    expect(result).toEqual({ ok: true, data: { id: "tier-2" } });
    expect(fake.updates).toContainEqual({
      table: "events",
      payload: { price_from: 40, capacity: 125 },
    });
  });

  it("preserves an unlimited tier and excludes it from the capacity total", async () => {
    const fake = fakeTierClient([
      {
        id: "tier-1",
        event_id: "evt-1",
        name: "General Admission",
        price: 50,
        available: 0,
        unlimited: true,
      },
      { id: "tier-2", event_id: "evt-1", name: "VIP / Premium", price: 120, available: 50 },
    ]);
    state.client = fake.client;

    const result = await actions.updateTicketTier({
      businessId: "biz-1",
      tierId: "tier-1",
      name: "General Admission",
      price: 40,
      available: 0,
      unlimited: true,
    });

    expect(result).toEqual({ ok: true, data: { id: "tier-1" } });
    expect(fake.tiers.find((tier) => tier.id === "tier-1")).toMatchObject({
      available: 0,
      unlimited: true,
    });
    expect(fake.updates).toContainEqual({
      table: "events",
      payload: { price_from: 40, capacity: 50 },
    });
  });

  it("keeps a Free entry tier at zero when it is edited", async () => {
    const fake = fakeTierClient([
      { id: "tier-1", event_id: "evt-1", name: "General Admission", price: 50, available: 100 },
      { id: "tier-2", event_id: "evt-1", name: "VIP / Premium", price: 120, available: 50 },
    ]);
    state.client = fake.client;

    const result = await actions.updateTicketTier({
      businessId: "biz-1",
      tierId: "tier-2",
      name: "Free entry",
      price: 99,
      available: 25,
    });

    expect(result).toEqual({ ok: true, data: { id: "tier-2" } });
    expect(fake.tiers.find((tier) => tier.id === "tier-2")?.price).toBe(0);
    expect(fake.updates).toContainEqual({
      table: "events",
      payload: { price_from: 0, capacity: 125 },
    });
  });

  it("refuses to remove the only ticket type on an event", async () => {
    const fake = fakeTierClient([
      { id: "tier-1", event_id: "evt-1", name: "General Admission", price: 50, available: 100 },
    ]);
    state.client = fake.client;

    const result = await actions.deleteTicketTier({
      businessId: "biz-1",
      tierId: "tier-1",
    });

    expect(result).toEqual({ ok: false, error: "An event needs at least one ticket type." });
    expect(fake.deletes).toEqual([]);
  });

  it("recomputes the event's totals after removing a tier", async () => {
    const fake = fakeTierClient([
      { id: "tier-1", event_id: "evt-1", name: "General Admission", price: 50, available: 100 },
      { id: "tier-2", event_id: "evt-1", name: "VIP / Premium", price: 120, available: 50 },
    ]);
    state.client = fake.client;

    const result = await actions.deleteTicketTier({
      businessId: "biz-1",
      tierId: "tier-1",
    });

    expect(result).toEqual({ ok: true, data: { id: "tier-1" } });
    expect(fake.updates).toContainEqual({
      table: "events",
      payload: { price_from: 120, capacity: 50 },
    });
  });
});

function fakePublishClient(tierError: Error | null = null) {
  const inserted: { table: string; payload: unknown }[] = [];
  const deleted: { table: string; column: string; value: unknown }[] = [];
  const client = {
    from: (table: string) => ({
      insert: async (payload: unknown) => {
        inserted.push({ table, payload });
        return { error: table === "event_tiers" && tierError ? tierError : null };
      },
      delete: () => ({
        eq: async (column: string, value: unknown) => {
          deleted.push({ table, column, value });
          return { error: null };
        },
      }),
    }),
  };
  return { client, inserted, deleted };
}

function fakeSettlementClient() {
  return {
    from: (table: string) => ({
      update: (payload: Record<string, unknown>) => ({
        eq: async () => {
          state.updateWrites.push({ table, payload });
          return { error: state.updateError };
        },
      }),
    }),
  };
}

function fakeEditClient(row: Record<string, unknown>) {
  const updates: { table: string; payload: Record<string, unknown> }[] = [];
  const client = {
    from: (table: string) => ({
      select: () => {
        const chain = {
          eq: () => chain,
          in: () => chain,
          maybeSingle: async () => ({
            data: table === "menu_items" || table === "events" ? { id: `${table}-1`, ...row } : null,
            error: null,
          }),
        };
        return chain;
      },
      update: (payload: Record<string, unknown>) => {
        let recorded = false;
        const chain = {
          eq: () => {
            if (!recorded) {
              updates.push({ table, payload });
              recorded = true;
            }
            return chain;
          },
          then: (
            resolve: (value: { error: null }) => unknown,
            reject: (reason: unknown) => unknown,
          ) => Promise.resolve({ error: null }).then(resolve, reject),
        };
        return chain;
      },
    }),
  };
  return { client, updates };
}

describe("seller withdrawals", () => {
  beforeEach(() => {
    state.client = null;
    state.writes = [];
    state.gateCalls = [];
    state.missingBusiness = false;
  });

  function withdrawalClient(options?: {
    claim?: { amount_pesewas: number; payout_ids: string[] } | null;
    claimError?: Error | null;
    recipient?: string | null;
  }) {
    const rpcs: { name: string; params: Record<string, unknown> }[] = [];
    const client = {
      rpc: async (name: string, params: Record<string, unknown>) => {
        rpcs.push({ name, params });
        if (name === "claim_seller_payouts") {
          return { data: options?.claim ?? null, error: options?.claimError ?? null };
        }
        return { data: null, error: null };
      },
      from: (table: string) => ({
        select: () => {
          const chain = {
            eq: () => chain,
            maybeSingle: async () => ({
              data:
                table === "businesses"
                  ? {
                      transfer_recipient_code: options?.recipient ?? "REC-1",
                      name: "Ama's Kitchen",
                    }
                  : null,
              error: null,
            }),
          };
          return chain;
        },
      }),
    };
    return { client, rpcs };
  }

  it("reports the exact summary scoped to the approved business", async () => {
    const { client, rpcs } = withdrawalClient();
    const summary = {
      available_pesewas: 1500,
      processing_pesewas: 200,
      paid_pesewas: 4000,
      ready: true,
      recent: [
        {
          id: "p-1",
          amount_pesewas: 1500,
          status: "pending",
          reason: "Settlement from a paid purchase",
          created_at: "2026-12-28T10:00:00.000Z",
          paid_at: null,
        },
      ],
    };
    (client as unknown as { rpc: (name: string, params: Record<string, unknown>) => Promise<unknown> }).rpc =
      async (name, params) => {
        rpcs.push({ name, params });
        return { data: summary, error: null };
      };
    state.client = client;

    const result = await actions.getSellerWithdrawal({ kind: "restaurant", businessId: "biz-1" });

    expect(result).toEqual({
      ok: true,
      data: {
        availablePesewas: 1500,
        processingPesewas: 200,
        paidPesewas: 4000,
        ready: true,
        recent: [
          {
            id: "p-1",
            amountPesewas: 1500,
            status: "pending",
            reason: "Settlement from a paid purchase",
            createdAt: "2026-12-28T10:00:00.000Z",
            paidAt: null,
          },
        ],
      },
    });
    expect(rpcs).toEqual([
      {
        name: "seller_withdrawal_summary",
        params: { p_business_id: "biz-1", p_user_id: "user-1" },
      },
    ]);
  });

  it("claims, transfers and completes a withdrawal", async () => {
    const { client, rpcs } = withdrawalClient({
      claim: { amount_pesewas: 1500, payout_ids: ["p-1", "p-2"] },
    });
    state.client = client;

    const result = await actions.withdrawSellerBalance({
      kind: "restaurant",
      businessId: "biz-1",
      expectedAmountPesewas: 1500,
    });

    expect(result).toEqual({
      ok: true,
      data: { amountPesewas: 1500, transferCode: "TRF-1" },
    });
    expect(rpcs.map((entry) => entry.name)).toEqual([
      "claim_seller_payouts",
      "record_seller_payout_result",
    ]);
    expect(rpcs[0].params).toEqual({
      p_business_id: "biz-1",
      p_user_id: "user-1",
      p_expected_amount_pesewas: 1500,
      p_transfer_reference: "SD-TEST-REF",
    });
    expect(rpcs[1].params).toEqual({
      p_payout_ids: ["p-1", "p-2"],
      p_transfer_code: "TRF-1",
      p_recipient_code: "REC-1",
      p_paid: true,
    });
  });

  it("leaves a pending transfer processing until the webhook settles it", async () => {
    const { client, rpcs } = withdrawalClient({
      claim: { amount_pesewas: 1500, payout_ids: ["p-1"] },
    });
    const { requestTransfer } = await import("@/lib/payments/paystack");
    vi.mocked(requestTransfer).mockResolvedValueOnce({
      ok: true,
      message: "Transfer queued",
      transferCode: "TRF-1",
      status: "pending",
    });
    state.client = client;

    const result = await actions.withdrawSellerBalance({
      kind: "restaurant",
      businessId: "biz-1",
      expectedAmountPesewas: 1500,
    });

    expect(result).toEqual({
      ok: true,
      data: { amountPesewas: 1500, transferCode: "TRF-1" },
    });
    expect(rpcs.map((entry) => entry.name)).toEqual([
      "claim_seller_payouts",
      "record_seller_payout_result",
    ]);
    expect(rpcs[1].params).toMatchObject({ p_paid: false, p_transfer_code: "TRF-1" });
  });

  it("keeps an ambiguous transfer processing so its saved reference can reconcile it", async () => {
    const { client, rpcs } = withdrawalClient({
      claim: { amount_pesewas: 1500, payout_ids: ["p-1"] },
    });
    const { requestTransfer } = await import("@/lib/payments/paystack");
    vi.mocked(requestTransfer).mockRejectedValueOnce(new Error("network down"));
    state.client = client;

    const result = await actions.withdrawSellerBalance({
      kind: "restaurant",
      businessId: "biz-1",
      expectedAmountPesewas: 1500,
    });

    expect(result).toEqual({
      ok: false,
      error: "We could not confirm that withdrawal. Check your payout history before trying again.",
    });
    expect(rpcs.map((entry) => entry.name)).toEqual(["claim_seller_payouts"]);
    expect(rpcs[0].params).toMatchObject({ p_transfer_reference: "SD-TEST-REF" });
  });

  it("restores the claimed balance when the transfer fails", async () => {
    const { client, rpcs } = withdrawalClient({
      claim: { amount_pesewas: 1500, payout_ids: ["p-1"] },
    });
    const { requestTransfer } = await import("@/lib/payments/paystack");
    vi.mocked(requestTransfer).mockResolvedValueOnce({
      ok: false,
      message: "Bank unavailable",
      transferCode: null,
      status: "failed",
    });
    state.client = client;

    const result = await actions.withdrawSellerBalance({
      kind: "restaurant",
      businessId: "biz-1",
      expectedAmountPesewas: 1500,
    });

    expect(result).toEqual({ ok: false, error: "Bank unavailable" });
    expect(rpcs.map((entry) => entry.name)).toEqual([
      "claim_seller_payouts",
      "restore_seller_payouts",
    ]);
    expect(rpcs[1].params).toEqual({
      p_payout_ids: ["p-1"],
      p_reason: "Bank unavailable",
    });
  });

  it("refuses a stale expected balance before claiming anything", async () => {
    const { client, rpcs } = withdrawalClient({
      claimError: new Error("The available balance changed. Refresh and try again."),
    });
    state.client = client;

    const result = await actions.withdrawSellerBalance({
      kind: "restaurant",
      businessId: "biz-1",
      expectedAmountPesewas: 1000,
    });

    expect(result).toEqual({
      ok: false,
      error: "The available balance changed. Refresh and try again.",
    });
    expect(rpcs.map((entry) => entry.name)).toEqual(["claim_seller_payouts"]);
  });

  it("does not claim below the minimum withdrawal", async () => {
    const { client, rpcs } = withdrawalClient();
    state.client = client;

    const result = await actions.withdrawSellerBalance({
      kind: "restaurant",
      businessId: "biz-1",
      expectedAmountPesewas: 50,
    });

    expect(result).toEqual({ ok: false, error: "The minimum withdrawal is GHC1." });
    expect(rpcs).toEqual([]);
  });
});

describe("payCommission", () => {
  beforeEach(() => {
    state.client = null;
    state.gateCalls = [];
    state.commissionCalls = [];
  });

  it("refuses a charge that belongs to another business", async () => {
    const client = {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({
              data: {
                id: "pay-1",
                payer_user_id: "user-1",
                business_id: "biz-2",
                status: "pending",
              },
              error: null,
            }),
          }),
        }),
      }),
    };
    state.client = client;

    const result = await actions.payCommission({ paymentId: "pay-1", businessId: "biz-1" });

    expect(result).toEqual({
      ok: false,
      error: "That charge does not belong to your business.",
    });
    expect(state.commissionCalls).toEqual([]);
  });
});
describe("order status transitions", () => {
  function orderClient(status: string, overrides: Record<string, unknown> = {}) {
    const updates: { table: string; payload: Record<string, unknown> }[] = [];
    const client = {
      from: (table: string) => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () =>
              table === "orders"
                ? {
                    data: {
                      id: "ord-1",
                      status,
                      restaurant_id: "rst-1",
                      fulfilment: "delivery",
                      user_id: "cust-1",
                      reference: "FLS-REF-1",
                      number: "1001",
                      ...overrides,
                    },
                    error: null,
                  }
                : { data: { seller_user_id: "user-1", owner_user_id: "user-1" }, error: null },
          }),
        }),
        update: (payload: Record<string, unknown>) => ({
          eq: async () => {
            updates.push({ table, payload });
            return { error: null };
          },
        }),
      }),
    };
    return { client, updates };
  }

  beforeEach(() => {
    state.gateCalls = [];
    state.missingBusiness = false;
    state.notifications = [];
    state.notificationError = null;
  });

  it("refuses to complete an order the kitchen has not accepted", async () => {
    const { client, updates } = orderClient("awaiting confirmation");
    state.client = client;

    const result = await actions.completeOrder({ orderId: "ord-1" });

    expect(result).toEqual({ ok: false, error: "Accept the order before completing it." });
    expect(updates).toEqual([]);
  });

  it("refuses to reopen a delivered order", async () => {
    const { client, updates } = orderClient("delivered");
    state.client = client;

    const result = await actions.confirmOrder({ orderId: "ord-1" });

    expect(result).toEqual({ ok: false, error: "That order has already been delivered." });
    expect(updates).toEqual([]);
  });

  it("accepting an order notifies the customer", async () => {
    const { client, updates } = orderClient("awaiting confirmation");
    state.client = client;

    const result = await actions.confirmOrder({ orderId: "ord-1" });

    expect(result).toEqual({ ok: true, data: { status: "preparing" } });
    expect(updates).toEqual([{ table: "orders", payload: { status: "preparing" } }]);
    expect(state.notifications).toEqual([
      {
        name: "notifyOrderUpdate",
        args: {
          userId: "cust-1",
          orderId: "ord-1",
          reference: "FLS-REF-1",
          status: "preparing",
        },
      },
    ]);
  });

  it("sends a preparing delivery order out and notifies the customer", async () => {
    const { client, updates } = orderClient("preparing");
    state.client = client;

    const result = await actions.markOrderOnTheWay({ orderId: "ord-1" });

    expect(result).toEqual({ ok: true, data: { status: "on the way" } });
    expect(updates).toEqual([{ table: "orders", payload: { status: "on the way" } }]);
    expect(state.notifications).toEqual([
      {
        name: "notifyOrderUpdate",
        args: {
          userId: "cust-1",
          orderId: "ord-1",
          reference: "FLS-REF-1",
          status: "on the way",
        },
      },
    ]);
  });

  it("refuses to send out a pickup order", async () => {
    const { client, updates } = orderClient("preparing", { fulfilment: "pickup" });
    state.client = client;

    const result = await actions.markOrderOnTheWay({ orderId: "ord-1" });

    expect(result).toEqual({ ok: false, error: "Only delivery orders can be sent out." });
    expect(updates).toEqual([]);
    expect(state.notifications).toEqual([]);
  });

  it("refuses to send out an order awaiting confirmation", async () => {
    const { client, updates } = orderClient("awaiting confirmation");
    state.client = client;

    const result = await actions.markOrderOnTheWay({ orderId: "ord-1" });

    expect(result).toEqual({
      ok: false,
      error: "Accept the order before sending it out.",
    });
    expect(updates).toEqual([]);
  });

  it("refuses to send out an order that is already on the way", async () => {
    const { client, updates } = orderClient("on the way");
    state.client = client;

    const result = await actions.markOrderOnTheWay({ orderId: "ord-1" });

    expect(result).toEqual({
      ok: false,
      error: "Only a preparing delivery order can go out.",
    });
    expect(updates).toEqual([]);
  });

  it("completing an order notifies the customer exactly once", async () => {
    const { client, updates } = orderClient("on the way");
    state.client = client;

    const result = await actions.completeOrder({ orderId: "ord-1" });

    expect(result).toEqual({ ok: true, data: { status: "delivered" } });
    expect(updates).toEqual([{ table: "orders", payload: { status: "delivered" } }]);
    expect(state.notifications).toEqual([
      {
        name: "notifyCompletion",
        args: {
          userId: "cust-1",
          refType: "order",
          refId: "ord-1",
          reference: "FLS-REF-1",
        },
      },
    ]);
  });

  it("keeps the status change when the lifecycle notification fails", async () => {
    const { client, updates } = orderClient("preparing");
    state.client = client;
    state.notificationError = new Error("push down");
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await actions.markOrderOnTheWay({ orderId: "ord-1" });

    expect(result).toEqual({ ok: true, data: { status: "on the way" } });
    expect(updates).toEqual([{ table: "orders", payload: { status: "on the way" } }]);
    expect(state.notifications).toHaveLength(1);
    logged.mockRestore();
  });
});
