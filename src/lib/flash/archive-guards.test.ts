import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  client: null as unknown,
  reserveCalls: 0,
  insertCalls: 0,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/auth/server", () => ({
  currentUserId: async () => "user-1",
  currentClerkIdentity: async () => ({ email: "customer@example.test" }),
}));
vi.mock("@/lib/dispatch/client", () => ({
  cancelDispatchJob: vi.fn(),
  createDispatchJob: vi.fn(),
  dispatchConfigured: () => false,
}));
vi.mock("@/lib/env", () => ({ getEnv: () => ({}) }));
vi.mock("@/lib/media/cloudinary", () => ({ commitImageWrite: vi.fn() }));
vi.mock("@/lib/media/seller-images", () => ({
  requireOwnedSellerImage: vi.fn(),
  sellerImageAlt: vi.fn(),
}));
vi.mock("@/lib/media/url", () => ({ publicIdFromUrl: vi.fn() }));
vi.mock("@/lib/references", () => ({ newDatedReference: () => "SD-20261228-ABCD1234" }));
vi.mock("@/lib/payments/paystack", () => ({ paystackConfigured: () => false }));
vi.mock("@/lib/payments/commission", () => ({
  platformSettings: async () => ({
    goodsCommissionBps: 0,
    selfDeliveryGoodsCommissionBps: 0,
    deliveryCommissionBps: 0,
    payoutHoldHours: 48,
    freeEventAttendeeFeePesewas: 0,
    ridePerKmPesewas: 0,
    parcelPerKmPesewas: 0,
    deliveryPerKmPesewas: 0,
    deliveryBaseKm: 0,
  }),
  computeTicketCommission: () => ({ commissionPesewas: 0 }),
}));
vi.mock("@/lib/payments/service", () => ({
  confirmDelivery: vi.fn(),
  recordCashCommission: vi.fn(),
  startCheckout: vi.fn(),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => mocks.client }));
vi.mock("@/lib/notifications/service", () => ({
  notifyCompletion: vi.fn(),
  notifyManagerNewSale: vi.fn(),
  notifyPurchaseConfirmed: vi.fn(),
  notifyVendorNewOrder: vi.fn(),
}));
vi.mock("./profile", () => ({
  ensureProfile: async () => ({ name: "Ama", email: "customer@example.test" }),
}));
vi.mock("./repository", () => ({ isBusinessAccount: async () => false }));

import { bookTicket, bookTicketBatch, requestTickets } from "./actions";

function archivedClient() {
  return {
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => {
            if (table === "event_tiers") {
              return {
                data: {
                  id: "tier-1",
                  name: "General",
                  price: 50,
                  event_id: "evt-1",
                  available: 10,
                  unlimited: false,
                  sales_closed: false,
                  events: {
                    owner_user_id: "owner-1",
                    title: "Show",
                    business_id: "biz-retired",
                    closed_at: null,
                  },
                },
                error: null,
              };
            }
            if (table === "events") {
              return {
                data: { closed_at: null, business_id: "biz-retired" },
                error: null,
              };
            }
            if (table === "businesses") {
              return {
                data: { archived_at: "2026-12-28T10:00:00.000Z" },
                error: null,
              };
            }
            return { data: null, error: null };
          },
        }),
      }),
      insert: async () => {
        mocks.insertCalls += 1;
        return { error: null };
      },
    }),
    rpc: async () => {
      mocks.reserveCalls += 1;
      return { error: null };
    },
  };
}

beforeEach(() => {
  mocks.client = archivedClient();
  mocks.reserveCalls = 0;
  mocks.insertCalls = 0;
});

describe("archived-business guards on public actions", () => {
  it("refuses to book a ticket for an archived event business", async () => {
    const result = await bookTicket({ eventId: "evt-1", tierId: "tier-1", quantity: 1 });

    expect(result).toEqual({ ok: false, error: "That event is no longer available." });
    expect(mocks.reserveCalls).toBe(0);
  });

  it("refuses a ticket request for an archived event business", async () => {
    const result = await requestTickets({
      eventId: "evt-1",
      tierId: "tier-1",
      name: "Ama",
      phone: "0240000000",
      email: "ama@example.test",
      quantity: 1,
    });

    expect(result).toEqual({ ok: false, error: "That event is no longer available." });
    expect(mocks.insertCalls).toBe(0);
  });

  it("refuses a batch booking for an archived event business", async () => {
    const result = await bookTicketBatch({ lines: [{ tierId: "tier-1", quantity: 1 }] });

    expect(result).toEqual({ ok: false, error: "That event is no longer available." });
    expect(mocks.reserveCalls).toBe(0);
  });
});
