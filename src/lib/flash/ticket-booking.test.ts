import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  client: null as unknown,
  rpcs: [] as { name: string; args: Record<string, unknown> }[],
  inserts: [] as { table: string; payload: unknown }[],
  startCheckout: vi.fn(),
  reserveError: null as { message: string } | null,
  paymentInsertError: null as { message: string } | null,
  tiers: {} as Record<string, unknown>,
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/server", () => ({
  currentUserId: async () => "user-1",
  currentClerkIdentity: async () => ({ email: "buyer@example.test", name: "Ama" }),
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
vi.mock("@/lib/references", () => ({ newDatedReference: () => "SD-20261229-ABCD1234" }));
vi.mock("@/lib/payments/paystack", () => ({ paystackConfigured: () => true }));
vi.mock("@/lib/payments/commission", async () => {
  const actual = await vi.importActual<typeof import("@/lib/payments/commission-math")>(
    "@/lib/payments/commission-math",
  );
  return {
    computeTicketCommission: actual.computeTicketCommission,
    platformSettings: async () => actual.DEMO_SETTINGS,
  };
});
vi.mock("@/lib/payments/service", () => ({
  confirmDelivery: vi.fn(),
  recordCashCommission: vi.fn(),
  startCheckout: mocks.startCheckout,
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => mocks.client }));
vi.mock("@/lib/notifications/service", () => ({
  notifyCompletion: vi.fn(),
  notifyManagerNewSale: vi.fn(),
  notifyPurchaseConfirmed: vi.fn(),
  notifyVendorNewOrder: vi.fn(),
}));
vi.mock("./profile", () => ({
  ensureProfile: async () => ({ name: "Ama", email: "buyer@example.test" }),
}));
vi.mock("./repository", () => ({ isBusinessAccount: async () => false }));

import { bookTicket, bookTicketBatch } from "./actions";

function tier(id: string, eventId: string, price: number, owner = "owner-1", businessId = "biz-1") {
  return {
    id,
    name: price === 0 ? "Free" : "General",
    price,
    event_id: eventId,
    available: 10,
    unlimited: false,
    sales_closed: false,
    events: {
      owner_user_id: owner,
      seller_user_id: owner,
      title: `Event ${eventId}`,
      business_id: businessId,
      closed_at: null,
    },
  };
}

beforeEach(() => {
  mocks.rpcs = [];
  mocks.inserts = [];
  mocks.reserveError = null;
  mocks.paymentInsertError = null;
  mocks.startCheckout.mockReset();
  mocks.startCheckout.mockResolvedValue({
    reference: "PAY-1",
    checkoutUrl: "https://checkout.paystack.test/abc",
    accessCode: "acc-1",
    amountPesewas: 10000,
    email: "buyer@example.test",
    demo: false,
  });
  mocks.tiers = {
    "tier-1": tier("tier-1", "evt-1", 50),
    "tier-2": tier("tier-2", "evt-2", 25, "owner-2", "biz-2"),
    "tier-free": tier("tier-free", "evt-1", 0),
  };
  mocks.client = {
    from(table: string) {
      return {
        select() {
          return {
            eq(column: string, value: unknown) {
              return {
                maybeSingle: async () => {
                  if (table === "event_tiers") {
                    return { data: mocks.tiers[String(value)], error: null };
                  }
                  if (table === "businesses") {
                    return { data: { archived_at: null }, error: null };
                  }
                  return { data: null, error: null };
                },
              };
            },
          };
        },
        insert(payload: unknown) {
          mocks.inserts.push({ table, payload });
          if (table === "payments" && mocks.paymentInsertError) {
            return { error: mocks.paymentInsertError };
          }
          return { error: null };
        },
        update() {
          return {
            in() {
              return {
                eq: async () => ({ error: null }),
              };
            },
          };
        },
      };
    },
    rpc(name: string, args: Record<string, unknown>) {
      mocks.rpcs.push({ name, args });
      if (name === "reserve_ticket") return Promise.resolve({ error: mocks.reserveError });
      return Promise.resolve({ error: null });
    },
  } as unknown;
});

describe("ticket booking payment attribution", () => {
  it("sends every paid batch line to checkout with its own seller and business", async () => {
    const result = await bookTicketBatch({
      lines: [
        { tierId: "tier-1", quantity: 1 },
        { tierId: "tier-2", quantity: 2 },
      ],
      paymentMethod: "online",
    });

    expect(result.ok).toBe(true);
    expect(mocks.startCheckout).toHaveBeenCalledTimes(1);
    const input = mocks.startCheckout.mock.calls[0][0];
    expect(input).toMatchObject({ kind: "ticket", itemsCedis: 100 });
    expect(input.ticketLines).toHaveLength(2);
    expect(input.ticketLines[0]).toMatchObject({
      eventId: "evt-1",
      sellerUserId: "owner-1",
      businessId: "biz-1",
      quantity: 1,
      unitPricePesewas: 5000,
      commissionPesewas: 150,
      sellerNetPesewas: 4850,
    });
    expect(input.ticketLines[1]).toMatchObject({
      eventId: "evt-2",
      sellerUserId: "owner-2",
      businessId: "biz-2",
      quantity: 2,
      unitPricePesewas: 2500,
      commissionPesewas: 150,
      sellerNetPesewas: 4850,
    });

    const reserved = mocks.rpcs.filter((entry) => entry.name === "reserve_ticket");
    expect(reserved).toHaveLength(2);
    expect(input.ticketLines.map((line: { ticketId: string }) => line.ticketId)).toEqual(
      reserved.map((entry) => entry.args.p_ticket_id),
    );
  });

  it("rejects cash ticket baskets before reserving any seat", async () => {
    const result = await bookTicketBatch({
      lines: [{ tierId: "tier-1", quantity: 1 }],
      paymentMethod: "cash",
    });

    expect(result).toEqual({
      ok: false,
      error: "Tickets are paid online only.",
    });
    expect(mocks.rpcs.some((entry) => entry.name === "reserve_ticket")).toBe(false);
    expect(mocks.startCheckout).not.toHaveBeenCalled();
  });

  it("releases every reserved ticket when checkout throws", async () => {
    mocks.startCheckout.mockRejectedValue(new Error("provider down"));

    const result = await bookTicketBatch({
      lines: [
        { tierId: "tier-1", quantity: 1 },
        { tierId: "tier-2", quantity: 1 },
      ],
    });

    expect(result).toEqual({ ok: false, error: "We could not start the payment." });

    const reserved = mocks.rpcs.filter((entry) => entry.name === "reserve_ticket");
    const released = mocks.rpcs.filter((entry) => entry.name === "release_ticket");
    expect(reserved).toHaveLength(2);
    expect(released.map((entry) => entry.args.p_ticket_id)).toEqual(
      reserved.map((entry) => entry.args.p_ticket_id),
    );
  });

  it("releases a single ticket when checkout throws instead of leaving it pending", async () => {
    mocks.startCheckout.mockRejectedValue(new Error("provider down"));

    const result = await bookTicket({
      eventId: "evt-1",
      tierId: "tier-1",
      quantity: 1,
      paymentMethod: "online",
    });

    expect(result).toEqual({ ok: false, error: "We could not start the payment." });
    const reserved = mocks.rpcs.filter((entry) => entry.name === "reserve_ticket");
    const released = mocks.rpcs.filter((entry) => entry.name === "release_ticket");
    expect(reserved).toHaveLength(1);
    expect(released).toHaveLength(1);
    expect(released[0].args.p_ticket_id).toBe(reserved[0].args.p_ticket_id);
  });

  it("links free batch tickets to a due commission payment with their ticket id", async () => {
    const result = await bookTicketBatch({
      lines: [
        { tierId: "tier-free", quantity: 2 },
        { tierId: "tier-1", quantity: 1 },
      ],
      paymentMethod: "online",
    });

    expect(result.ok).toBe(true);
    const due = mocks.inserts.find(
      (entry) =>
        entry.table === "payments" &&
        (entry.payload as { id?: string }).id?.startsWith("due"),
    );
    expect(due?.payload).toMatchObject({
      kind: "ticket",
      status: "pending",
      business_id: "biz-1",
      amount_pesewas: 200,
    });
    expect((due?.payload as { ticket_id?: string }).ticket_id).toBe(
      mocks.rpcs.find((entry) => entry.name === "reserve_ticket")?.args.p_ticket_id,
    );
    expect(mocks.startCheckout.mock.calls[0][0].ticketLines).toHaveLength(1);
  });

it("releases a free ticket when its commission charge cannot be recorded", async () => {
    mocks.paymentInsertError = { message: "write failed" };

    const result = await bookTicket({
      eventId: "evt-1",
      tierId: "tier-free",
      quantity: 1,
    });

    expect(result).toEqual({
      ok: false,
      error: "We could not finish that booking. Please try again.",
    });
    const reserved = mocks.rpcs.find((entry) => entry.name === "reserve_ticket");
    expect(mocks.rpcs).toContainEqual({
      name: "release_ticket",
      args: { p_ticket_id: reserved?.args.p_ticket_id },
    });
  });

  it("releases every batch reservation when a free ticket's commission cannot be recorded", async () => {
    mocks.paymentInsertError = { message: "write failed" };

    const result = await bookTicketBatch({
      lines: [
        { tierId: "tier-1", quantity: 1 },
        { tierId: "tier-free", quantity: 2 },
      ],
    });

    expect(result).toEqual({
      ok: false,
      error: "We could not finish that booking. Please try again.",
    });
    const reserved = mocks.rpcs.filter((entry) => entry.name === "reserve_ticket");
    const released = mocks.rpcs.filter((entry) => entry.name === "release_ticket");
    expect(reserved).toHaveLength(2);
    expect(released.map((entry) => entry.args.p_ticket_id)).toEqual(
      reserved.map((entry) => entry.args.p_ticket_id),
    );
    expect(mocks.startCheckout).not.toHaveBeenCalled();
  });

  it("sweeps expired pending ticket reservations before holding new inventory", async () => {
    await bookTicket({ eventId: "evt-1", tierId: "tier-1", quantity: 1 });

    const names = mocks.rpcs.map((entry) => entry.name);
    expect(names.indexOf("release_expired_ticket_reservations")).toBeGreaterThanOrEqual(0);
    expect(names.indexOf("release_expired_ticket_reservations")).toBeLessThan(
      names.indexOf("reserve_ticket"),
    );
  });
});
