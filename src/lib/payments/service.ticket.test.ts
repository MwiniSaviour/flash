import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  client: null as unknown,
  verifyPaystackTransaction: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/server", () => ({ currentUserId: async () => "usr-1" }));
vi.mock("@/lib/notifications/service", () => ({
  notifyCompletion: vi.fn(),
  notifyPaymentReceived: vi.fn(),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => mocks.client }));
vi.mock("./commission", () => ({
  computeCommission: () => ({
    goodsPesewas: 0,
    deliveryPesewas: 0,
    totalPesewas: 0,
    sellerNetPesewas: 0,
    driverPesewas: 0,
    totalChargedPesewas: 0,
  }),
  platformSettings: async () => ({}),
}));
vi.mock("./paystack", () => ({
  paystackConfigured: () => true,
  initPaystackTransaction: vi.fn(),
  newReference: vi.fn(() => "FLP-1"),
  requestTransfer: vi.fn(),
  verifyPaystackTransaction: mocks.verifyPaystackTransaction,
}));

import { fulfilPayment } from "./service";

type Ticket = {
  id: string;
  user_id: string;
  quantity: number;
  unit_price_pesewas: number;
};

const PAYMENT = {
  id: "pay-1",
  reference: "REF-1",
  kind: "ticket",
  status: "pending",
  amount_pesewas: 2000,
  commission_pesewas: 100,
  seller_net_pesewas: 1900,
  driver_pesewas: 0,
  user_id: "usr-1",
  ticket_id: "tkt-1",
  order_id: null,
  ride_id: null,
  parcel_id: null,
  payer_user_id: null,
};

function makeClient(tickets: Ticket[]) {
  const updates: { table: string; payload: Record<string, unknown>; ids?: string[] }[] = [];
  const client = {
    from: (table: string) => ({
      select: () => {
        const chain = {
          eq: () => chain,
          maybeSingle: async () => ({ data: table === "payments" ? PAYMENT : tickets[0] ?? null, error: null }),
          then: (
            resolve: (value: { data: unknown; error: null }) => unknown,
            reject: (reason: unknown) => unknown,
          ) =>
            Promise.resolve({
              data: table === "payments" ? [PAYMENT] : tickets,
              error: null,
            }).then(resolve, reject),
        };
        return chain;
      },
      insert: async () => ({ error: null }),
      update: (payload: Record<string, unknown>) => {
        const chain = {
          eq: async () => {
            updates.push({ table, payload });
            return { error: null };
          },
          in: (_column: string, ids: string[]) => {
            updates.push({ table, payload, ids });
            return {
              eq: async () => ({ error: null }),
            };
          },
        };
        return chain;
      },
    }),
  };
  return { client, updates };
}

beforeEach(() => {
  mocks.verifyPaystackTransaction.mockReset();
  mocks.verifyPaystackTransaction.mockResolvedValue({
    status: "success",
    amountPesewas: PAYMENT.amount_pesewas,
  });
});

describe("fulfilPayment ticket guards", () => {
  it("confirms every pending ticket covered by the verified batch charge", async () => {
    const tickets: Ticket[] = [
      { id: "tkt-1", user_id: "usr-1", quantity: 1, unit_price_pesewas: 1000 },
      { id: "tkt-2", user_id: "usr-1", quantity: 1, unit_price_pesewas: 1000 },
    ];
    const { client, updates } = makeClient(tickets);
    mocks.client = client;

    const fulfilled = await fulfilPayment({
      event: "charge.success",
      data: { reference: "REF-1", status: "success" },
    });

    expect(fulfilled).toBe(true);
    const ticketUpdate = updates.find(
      (entry) => entry.table === "tickets" && entry.payload.status === "confirmed",
    );
    expect(ticketUpdate?.ids).toEqual(["tkt-1", "tkt-2"]);
  });

  it("refuses to confirm a ticket owned by a different customer", async () => {
    const tickets: Ticket[] = [
      { id: "tkt-1", user_id: "usr-2", quantity: 1, unit_price_pesewas: 2000 },
    ];
    const { client, updates } = makeClient(tickets);
    mocks.client = client;

    const fulfilled = await fulfilPayment({
      event: "charge.success",
      data: { reference: "REF-1", status: "success" },
    });

    expect(fulfilled).toBe(false);
    expect(updates.some((entry) => entry.payload.status === "confirmed")).toBe(false);
  });

  it("refuses to confirm when the linked tickets cost more than the charge", async () => {
    const tickets: Ticket[] = [
      { id: "tkt-1", user_id: "usr-1", quantity: 1, unit_price_pesewas: 5000 },
    ];
    const { client, updates } = makeClient(tickets);
    mocks.client = client;

    const fulfilled = await fulfilPayment({
      event: "charge.success",
      data: { reference: "REF-1", status: "success" },
    });

    expect(fulfilled).toBe(false);
    expect(updates.some((entry) => entry.payload.status === "confirmed")).toBe(false);
  });
});
