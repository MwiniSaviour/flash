import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  client: null as unknown,
  verifyPaystackTransaction: vi.fn(),
  notifyCompletion: vi.fn(),
  notifyPaymentReceived: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/server", () => ({ currentUserId: async () => "usr-1" }));
vi.mock("@/lib/notifications/service", () => ({
  notifyCompletion: mocks.notifyCompletion,
  notifyPaymentReceived: mocks.notifyPaymentReceived,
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

function makeClient(rpcResult: Record<string, unknown>) {
  const ops: { table: string; action: string; payload?: unknown }[] = [];

  function selectChain(result: { data: unknown; error: null }) {
    const chain = {
      eq: () => chain,
      maybeSingle: async () => result,
      then: (
        resolve: (value: { data: unknown; error: null }) => unknown,
        reject: (reason: unknown) => unknown,
      ) => Promise.resolve(result).then(resolve, reject),
    };
    return chain;
  }

  const client = {
    from: (table: string) => {
      ops.push({ table, action: "from" });
      return {
        select: (columns: string) => {
          ops.push({ table, action: "select", payload: columns });
          return selectChain({
            data: table === "payments" ? PAYMENT : table === "payouts" ? [] : null,
            error: null,
          });
        },
      };
    },
    rpc: async (name: string, args: unknown) => {
      ops.push({ table: "rpc", action: name, payload: args });
      return { data: rpcResult, error: null };
    },
  };

  return { client, ops };
}

beforeEach(() => {
  mocks.verifyPaystackTransaction.mockReset();
  mocks.verifyPaystackTransaction.mockResolvedValue({
    status: "success",
    amountPesewas: PAYMENT.amount_pesewas,
  });
  mocks.notifyCompletion.mockReset();
  mocks.notifyPaymentReceived.mockReset();
});

describe("fulfilPayment ticket guards", () => {
  it("confirms every pending ticket covered by the verified batch charge through the atomic RPC", async () => {
    const { client, ops } = makeClient({
      fulfilled: true,
      payment_id: PAYMENT.id,
      reference: PAYMENT.reference,
    });
    mocks.client = client;

    const fulfilled = await fulfilPayment({
      event: "charge.success",
      data: { reference: PAYMENT.reference, status: "success" },
    });

    expect(fulfilled).toBe(true);
    expect(ops).toContainEqual({
      table: "rpc",
      action: "fulfil_payment",
      payload: { p_reference: PAYMENT.reference },
    });
    expect(mocks.notifyPaymentReceived).toHaveBeenCalledTimes(1);
  });

  it("refuses to confirm a ticket owned by a different customer when the RPC rejects it", async () => {
    const { client, ops } = makeClient({
      fulfilled: false,
      reason: "ticket_mismatch",
      payment_id: PAYMENT.id,
      reference: PAYMENT.reference,
    });
    mocks.client = client;

    const fulfilled = await fulfilPayment({
      event: "charge.success",
      data: { reference: PAYMENT.reference, status: "success" },
    });

    expect(fulfilled).toBe(false);
    expect(mocks.notifyPaymentReceived).not.toHaveBeenCalled();
    expect(ops.some((op) => op.table === "payouts")).toBe(false);
  });

  it("refuses to confirm when the linked tickets cost more than the charge", async () => {
    const { client } = makeClient({
      fulfilled: false,
      reason: "ticket_mismatch",
      payment_id: PAYMENT.id,
      reference: PAYMENT.reference,
    });
    mocks.client = client;

    const fulfilled = await fulfilPayment({
      event: "charge.success",
      data: { reference: PAYMENT.reference, status: "success" },
    });

    expect(fulfilled).toBe(false);
    expect(mocks.notifyPaymentReceived).not.toHaveBeenCalled();
  });

  it("does not call fulfilment when Paystack reports a different amount", async () => {
    const { client, ops } = makeClient({ fulfilled: true });
    mocks.client = client;
    mocks.verifyPaystackTransaction.mockResolvedValue({
      status: "success",
      amountPesewas: PAYMENT.amount_pesewas - 1,
    });

    const fulfilled = await fulfilPayment({
      event: "charge.success",
      data: { reference: PAYMENT.reference, status: "success" },
    });

    expect(fulfilled).toBe(false);
    expect(ops.some((op) => op.action === "fulfil_payment")).toBe(false);
  });
});
