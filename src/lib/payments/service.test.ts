import { beforeEach, describe, expect, it, vi } from "vitest";

type Op = {
  table: string;
  action: string;
  payload?: unknown;
  columns?: string;
  filters: [string, unknown][];
};

const mocks = vi.hoisted(() => ({
  client: null as unknown,
  initPaystackTransaction: vi.fn(),
  newReference: vi.fn(() => "FLP-1"),
  requestTransfer: vi.fn(),
  verifyPaystackTransaction: vi.fn(),
  computeCommission: vi.fn(() => ({
    goodsPesewas: 100,
    deliveryPesewas: 0,
    totalPesewas: 100,
    sellerNetPesewas: 900,
    driverPesewas: 0,
    totalChargedPesewas: 1000,
  })),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/server", () => ({ currentUserId: async () => "usr-1" }));
vi.mock("@/lib/notifications/service", () => ({
  notifyCompletion: vi.fn(),
  notifyPaymentReceived: vi.fn(),
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => mocks.client }));
vi.mock("./commission", () => ({
  computeCommission: mocks.computeCommission,
  platformSettings: async () => ({}),
}));
vi.mock("./paystack", () => ({
  paystackConfigured: () => true,
  initPaystackTransaction: mocks.initPaystackTransaction,
  newReference: mocks.newReference,
  requestTransfer: mocks.requestTransfer,
  verifyPaystackTransaction: mocks.verifyPaystackTransaction,
}));

import {
  confirmDelivery,
  fulfilPayment,
  reconcilePayoutTransfer,
  recordCashCommission,
  releaseDriverPayoutForDispatch,
  startCheckout,
  startCommissionCheckout,
} from "./service";

type Handler = (op: Op) => { data?: unknown; error?: unknown } | undefined;

function clientFor(handler: Handler) {
  const ops: Op[] = [];
  const finish = (op: Op) => {
    const copy: Op = { ...op, filters: [...op.filters] };
    ops.push(copy);
    return handler(copy) ?? { data: null, error: null };
  };

  const builder = (table: string) => {
    const op: Op = { table, action: "select", filters: [] };
    const query: Record<string, unknown> = {
      select(columns?: string) {
        if (op.action !== "update") op.action = "select";
        op.columns = columns;
        return query;
      },
      insert(payload?: unknown) {
        op.action = "insert";
        op.payload = payload;
        return query;
      },
      update(payload?: unknown) {
        op.action = "update";
        op.payload = payload;
        return query;
      },
      delete() {
        op.action = "delete";
        return query;
      },
      eq(column: string, value: unknown) {
        op.filters.push([column, value]);
        return query;
      },
      in(column: string, value: unknown) {
        op.filters.push([`in:${column}`, value]);
        return query;
      },
      is(column: string, value: unknown) {
        op.filters.push([`is:${column}`, value]);
        return query;
      },
      limit() {
        return query;
      },
      maybeSingle() {
        return Promise.resolve(finish(op));
      },
      single() {
        return Promise.resolve(finish(op));
      },
      then(resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) {
        return Promise.resolve(finish(op)).then(resolve, reject);
      },
    };
    return query;
  };

  return {
    ops,
    from(table: string) {
      return builder(table);
    },
    rpc(name: string, args: unknown) {
      const op: Op = { table: "rpc", action: name, payload: args, filters: [] };
      return Promise.resolve(finish(op));
    },
  };
}

const checkout = {
  kind: "order" as const,
  userId: "usr-1",
  email: "buyer@example.com",
  itemsCedis: 10,
  deliveryFeeCedis: 0,
  selfDelivery: true,
};

const writes: [string, () => Promise<unknown>][] = [
  ["startCheckout", () => startCheckout(checkout)],
  [
    "fulfilPayment",
    () =>
      fulfilPayment({
        event: "charge.success",
        data: { reference: "FLP-1", status: "success" },
      }),
  ],
  ["confirmDelivery", () => confirmDelivery({ orderId: "ord-1", userId: "usr-1" })],
  [
    "recordCashCommission",
    () =>
      recordCashCommission({
        userId: "usr-1",
        itemsCedis: 10,
        deliveryFeeCedis: 0,
        selfDelivery: true,
      }),
  ],
  ["releaseDriverPayoutForDispatch", () => releaseDriverPayoutForDispatch({ jobId: "job-1" })],
  [
    "startCommissionCheckout",
    () => startCommissionCheckout({ paymentId: "pay-1", email: "planner@example.com" }),
  ],
  [
    "reconcilePayoutTransfer",
    () => reconcilePayoutTransfer({ event: "transfer.success", transferCode: "TRF-1" }),
  ],
];

describe("payment writes without a database", () => {
  it.each(writes)("%s fails closed instead of reporting success", async (_name, write) => {
    await expect(write()).rejects.toThrow("Database is not configured");
  });

  it("does not start a Paystack charge when no ledger row can be written", async () => {
    await expect(startCheckout(checkout)).rejects.toThrow("Database is not configured");
    expect(mocks.initPaystackTransaction).not.toHaveBeenCalled();
  });
});

describe("payment writes with a database", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.newReference.mockReturnValue("FLP-1");
    mocks.initPaystackTransaction.mockResolvedValue({
      ok: true,
      message: "ok",
      checkoutUrl: "https://checkout.paystack.test/abc",
      accessCode: "acc-1",
      reference: "FLP-1",
    });
    mocks.verifyPaystackTransaction.mockResolvedValue({
      status: "success",
      amountPesewas: 1000,
      reference: "FLP-1",
    });
    mocks.requestTransfer.mockResolvedValue({
      ok: true,
      message: "ok",
      transferCode: "TRF-1",
      status: "pending",
    });
  });

  it("stores every ticket line and charges the sum of the line commissions", async () => {
    mocks.client = clientFor((op) => {
      if (op.table === "payments" && op.action === "insert") return { error: null };
      if (op.table === "payment_ticket_lines" && op.action === "insert") return { error: null };
      return undefined;
    });

    const result = await startCheckout({
      kind: "ticket",
      userId: "usr-1",
      email: "buyer@example.com",
      itemsCedis: 100,
      deliveryFeeCedis: 0,
      selfDelivery: false,
      businessId: "biz-1",
      ticketId: "tkt-1",
      ticketLines: [
        {
          ticketId: "tkt-1",
          eventId: "evt-1",
          businessId: "biz-1",
          sellerUserId: "seller-1",
          quantity: 1,
          unitPricePesewas: 5000,
          commissionPesewas: 150,
          sellerNetPesewas: 4850,
        },
        {
          ticketId: "tkt-2",
          eventId: "evt-2",
          businessId: "biz-2",
          sellerUserId: "seller-2",
          quantity: 2,
          unitPricePesewas: 2500,
          commissionPesewas: 150,
          sellerNetPesewas: 4850,
        },
      ],
    });

    expect(result.reference).toBe("FLP-1");
    expect(mocks.computeCommission).not.toHaveBeenCalled();

    const client = mocks.client as ReturnType<typeof clientFor>;
    const payment = client.ops.find((op) => op.table === "payments" && op.action === "insert");
    expect(payment?.payload).toMatchObject({
      amount_pesewas: 10000,
      commission_pesewas: 300,
      seller_net_pesewas: 9700,
      business_id: "biz-1",
      ticket_id: "tkt-1",
    });

    const lines = client.ops.find(
      (op) => op.table === "payment_ticket_lines" && op.action === "insert",
    );
    expect(lines?.payload).toEqual([
      {
        payment_id: "FLP-1",
        ticket_id: "tkt-1",
        event_id: "evt-1",
        business_id: "biz-1",
        seller_user_id: "seller-1",
        quantity: 1,
        unit_price_pesewas: 5000,
        line_total_pesewas: 5000,
        commission_pesewas: 150,
        seller_net_pesewas: 4850,
      },
      {
        payment_id: "FLP-1",
        ticket_id: "tkt-2",
        event_id: "evt-2",
        business_id: "biz-2",
        seller_user_id: "seller-2",
        quantity: 2,
        unit_price_pesewas: 2500,
        line_total_pesewas: 5000,
        commission_pesewas: 150,
        seller_net_pesewas: 4850,
      },
    ]);
  });

  it("fulfils through the atomic RPC and releases all ticket seller payouts", async () => {
    const payment = {
      id: "pay-1",
      reference: "FLP-1",
      status: "pending",
      amount_pesewas: 1000,
      order_id: null,
      ticket_id: "tkt-1",
      seller_net_pesewas: 9700,
      user_id: "usr-1",
    };
    let claimed = 0;
    mocks.client = clientFor((op) => {
      if (op.table === "payments" && op.action === "select") return { data: payment, error: null };
      if (op.table === "rpc" && op.action === "fulfil_payment") {
        return {
          data: { fulfilled: true, payment_id: "pay-1", reference: "FLP-1" },
          error: null,
        };
      }
      if (
        op.table === "payouts" &&
        op.action === "select" &&
        op.filters.some(([key]) => key === "payment_id")
      ) {
        return {
          data: [{ id: "pay_seller_pay-1_tkt-1" }, { id: "pay_seller_pay-1_tkt-2" }],
          error: null,
        };
      }
      if (op.table === "payouts" && op.action === "select") {
        const id = op.filters.find(([key]) => key === "id")?.[1] as string;
        return {
          data: {
            id,
            payment_id: "pay-1",
            kind: "seller",
            status: "pending",
            amount_pesewas: 4850,
            reason: "Settlement from a paid purchase",
            recipient_code: "rcp-1",
          },
          error: null,
        };
      }
      if (op.table === "payouts" && op.action === "update") {
        if (op.filters.some(([key, value]) => key === "status" && value === "pending")) {
          claimed += 1;
          return { data: { id: "pay_seller_pay-1_tkt-1" }, error: null };
        }
        return { data: null, error: null };
      }
      return { data: null, error: null };
    });

    await expect(
      fulfilPayment({ event: "charge.success", data: { reference: "FLP-1", status: "success" } }),
    ).resolves.toBe(true);

    const client = mocks.client as ReturnType<typeof clientFor>;
    expect(client.ops).toContainEqual(
      expect.objectContaining({
        table: "rpc",
        action: "fulfil_payment",
        payload: { p_reference: "FLP-1" },
      }),
    );
    expect(client.ops.some((op) => op.table === "payments" && op.action === "update")).toBe(false);
    expect(claimed).toBe(2);
    expect(mocks.requestTransfer).toHaveBeenCalledTimes(2);
    expect(mocks.requestTransfer).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        recipient: "rcp-1",
        amountPesewas: 4850,
        reference: "sld-payout-pay_seller_pay-1_tkt-1",
      }),
    );
  });

  it("releases a seller payout to the recipient saved for that payout's business", async () => {
    mocks.client = clientFor((op) => {
      if (op.table === "payments" && op.action === "select") {
        return {
          data: {
            id: "pay-1",
            reference: "FLP-1",
            status: "success",
            amount_pesewas: 1000,
            order_id: null,
            ticket_id: "tkt-1",
            user_id: "usr-1",
          },
          error: null,
        };
      }
      if (
        op.table === "payouts" &&
        op.action === "select" &&
        op.filters.some(([key]) => key === "payment_id")
      ) {
        return { data: [{ id: "payout-1" }], error: null };
      }
      if (op.table === "payouts" && op.action === "select") {
        return {
          data: {
            id: "payout-1",
            payment_id: "pay-1",
            kind: "seller",
            business_id: "biz-1",
            user_id: "seller-1",
            status: "pending",
            amount_pesewas: 4850,
            reason: "Settlement from a paid purchase",
            recipient_code: null,
          },
          error: null,
        };
      }
      if (op.table === "businesses" && op.action === "select") {
        const scopedToBusiness = op.filters.some(
          ([key, value]) => key === "id" && value === "biz-1",
        );
        return {
          data: {
            transfer_recipient_code: scopedToBusiness ? "rcp-business-1" : "rcp-other-business",
          },
          error: null,
        };
      }
      if (op.table === "payouts" && op.action === "update") {
        return { data: { id: "payout-1" }, error: null };
      }
      return { data: null, error: null };
    });

    await fulfilPayment({
      event: "charge.success",
      data: { reference: "FLP-1", status: "success" },
    });

    expect(mocks.requestTransfer).toHaveBeenCalledWith(
      expect.objectContaining({ recipient: "rcp-business-1" }),
    );
    const client = mocks.client as ReturnType<typeof clientFor>;
    expect(
      client.ops.some(
        (op) =>
          op.table === "businesses" &&
          op.filters.some(
            ([key, value]) => key === "id" && value === "biz-1",
          ) &&
          op.filters.some(([key, value]) => key === "user_id" && value === "seller-1"),
      ),
    ).toBe(true);
  });

  it("does not move a payout to paid when Paystack accepts the transfer", async () => {
    mocks.client = clientFor((op) => {
      if (
        op.table === "payouts" &&
        op.action === "select" &&
        op.filters.some(([key]) => key === "payment_id")
      ) {
        return { data: [{ id: "pay_seller_pay-1" }], error: null };
      }
      if (op.table === "payouts" && op.action === "select") {
        return {
          data: {
            id: "pay_seller_pay-1",
            payment_id: "pay-1",
            kind: "seller",
            status: "pending",
            amount_pesewas: 900,
            reason: "Settlement",
            recipient_code: "rcp-1",
          },
          error: null,
        };
      }
      if (op.table === "payouts" && op.action === "update") {
        if (op.filters.some(([key, value]) => key === "status" && value === "pending")) {
          return { data: { id: "pay_seller_pay-1" }, error: null };
        }
        return { data: null, error: null };
      }
      if (op.table === "rides" || op.table === "parcels") {
        return { data: { id: "ride-1" }, error: null };
      }
      if (op.table === "payments" && op.action === "select") {
        return { data: [{ id: "pay-1", status: "success" }], error: null };
      }
      return { data: null, error: null };
    });

    await releaseDriverPayoutForDispatch({ jobId: "job-1" });

    const client = mocks.client as ReturnType<typeof clientFor>;
    const payoutUpdates = client.ops.filter(
      (op) => op.table === "payouts" && op.action === "update",
    );
    expect(payoutUpdates.some((op) => (op.payload as { status?: string }).status === "paid")).toBe(
      false,
    );
    expect(payoutUpdates.at(-1)?.payload).toMatchObject({ transfer_code: "TRF-1" });
  });

  it("reuses the existing commission reference and never overwrites it", async () => {
    const payment = {
      id: "due-1",
      reference: "DUE-ORIGINAL",
      status: "pending",
      amount_pesewas: 500,
    };
    mocks.client = clientFor((op) => {
      if (op.table === "payments" && op.action === "select") return { data: payment, error: null };
      return { data: null, error: null };
    });

    await expect(
      startCommissionCheckout({ paymentId: "due-1", email: "planner@example.com" }),
    ).resolves.toEqual({ ok: true, checkoutUrl: "https://checkout.paystack.test/abc" });

    expect(mocks.initPaystackTransaction).toHaveBeenCalledWith(
      expect.objectContaining({ reference: "DUE-ORIGINAL", amountPesewas: 500 }),
    );
    const client = mocks.client as ReturnType<typeof clientFor>;
    expect(client.ops.some((op) => op.table === "payments" && op.action === "update")).toBe(false);
  });

  it("requires delivery to be marked delivered before releasing held payouts", async () => {
    mocks.client = clientFor((op) => {
      if (op.table === "rpc" && op.action === "confirm_order_delivery") {
        return { data: { ok: false, reason: "not_delivered" }, error: null };
      }
      return { data: null, error: null };
    });

    await expect(confirmDelivery({ orderId: "ord-1", userId: "usr-1" })).resolves.toEqual({
      ok: false,
      error: "That order has not been delivered yet.",
    });

    const client = mocks.client as ReturnType<typeof clientFor>;
    expect(client.ops.some((op) => op.table === "payments")).toBe(false);
    expect(mocks.requestTransfer).not.toHaveBeenCalled();
  });

  it("confirms delivery atomically and then releases pending seller and driver payouts", async () => {
    mocks.client = clientFor((op) => {
      if (op.table === "rpc" && op.action === "confirm_order_delivery") {
        return { data: { ok: true, already_confirmed: false }, error: null };
      }
      if (op.table === "payments" && op.action === "select") {
        return { data: { id: "pay-1", status: "success" }, error: null };
      }
      if (
        op.table === "payouts" &&
        op.action === "select" &&
        op.filters.some(([key]) => key === "payment_id")
      ) {
        return { data: [{ id: "pay_driver_pay-1" }], error: null };
      }
      if (op.table === "payouts" && op.action === "select") {
        return {
          data: {
            id: "pay_driver_pay-1",
            payment_id: "pay-1",
            kind: "driver",
            status: "pending",
            amount_pesewas: 1000,
            reason: "Delivery",
            recipient_code: "rcp-driver",
          },
          error: null,
        };
      }
      if (op.table === "payouts" && op.action === "update") {
        return { data: { id: "pay_driver_pay-1" }, error: null };
      }
      return { data: null, error: null };
    });

    await expect(confirmDelivery({ orderId: "ord-1", userId: "usr-1" })).resolves.toEqual({
      ok: true,
    });

    const client = mocks.client as ReturnType<typeof clientFor>;
    expect(client.ops).toContainEqual(
      expect.objectContaining({
        table: "rpc",
        action: "confirm_order_delivery",
        payload: { p_order_id: "ord-1", p_user_id: "usr-1" },
      }),
    );
    expect(mocks.requestTransfer).toHaveBeenCalledTimes(1);
  });

  it("maps ownership and missing-order failures without leaking order state", async () => {
    mocks.client = clientFor((op) => {
      if (op.table === "rpc") return { data: { ok: false, reason: "not_owner" }, error: null };
      return { data: null, error: null };
    });

    await expect(confirmDelivery({ orderId: "ord-1", userId: "usr-1" })).resolves.toEqual({
      ok: false,
      error: "That order is not yours.",
    });
  });

  it("reconciles successful transfers to paid and never downgrades an already paid payout", async () => {
    mocks.client = clientFor((op) => {
      if (op.table === "payouts" && op.action === "update") {
        return { data: [{ id: "p-1" }], error: null };
      }
      return { data: null, error: null };
    });

    await expect(
      reconcilePayoutTransfer({ event: "transfer.success", transferCode: "TRF-1" }),
    ).resolves.toBe(true);

    mocks.client = clientFor((op) => {
      if (op.table === "payouts" && op.action === "update") {
        return { data: [], error: null };
      }
      return { data: null, error: null };
    });
    await expect(
      reconcilePayoutTransfer({ event: "transfer.failed", transferCode: "TRF-1" }),
    ).resolves.toBe(false);

    const failedClient = mocks.client as ReturnType<typeof clientFor>;
    const failedUpdate = failedClient.ops.find(
      (op) => op.table === "payouts" && op.action === "update",
    );
    expect(failedUpdate?.payload).toMatchObject({ status: "failed" });
    expect(failedUpdate?.filters).toContainEqual(["in:status", ["pending", "processing"]]);
  });
});
