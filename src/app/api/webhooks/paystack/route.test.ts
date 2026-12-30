import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const maybeSingle = vi.fn();
  const selectEq = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ eq: selectEq }));
  const insert = vi.fn();
  const updateEq = vi.fn();
  const update = vi.fn(() => ({ eq: updateEq }));
  const from = vi.fn(() => ({ select, insert, update }));
  return {
    maybeSingle,
    select,
    insert,
    update,
    updateEq,
    from,
    fulfilPayment: vi.fn(),
    reconcilePayoutTransfer: vi.fn(),
    createAdminClient: vi.fn(() => ({ from })),
  };
});

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  getEnv: () => ({ paystackWebhookSecret: "hub_secret" }),
}));
vi.mock("@/lib/payments/paystack", async () => {
  const { verifyWebhookSignature } = await import("@/lib/payments/signature");
  return {
    paystackConfigured: () => true,
    paystackKey: () => "sk_test",
    verifyWebhookSignature,
  };
});
vi.mock("@/lib/payments/service", () => ({
  fulfilPayment: mocks.fulfilPayment,
  reconcilePayoutTransfer: mocks.reconcilePayoutTransfer,
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: mocks.createAdminClient,
}));

import { POST } from "./route";

const body = JSON.stringify({
  event: "charge.success",
  data: { id: 123, reference: "FLP-1", status: "success", amount: 1000 },
});

function hubHeader(
  secret = "hub_secret",
  timestamp = Date.now(),
  raw = body,
): string {
  const v1 = createHmac("sha256", secret)
    .update(`${timestamp}.${raw}`)
    .digest("hex");
  return `t=${timestamp},v1=${v1}`;
}

function paystackHeader(secret = "sk_test", raw = body): string {
  return createHmac("sha512", secret).update(raw).digest("hex");
}

function request(headers: Record<string, string>, raw = body): Request {
  return new Request("http://localhost/api/webhooks/paystack", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: raw,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.maybeSingle.mockResolvedValue({ data: null, error: null });
  mocks.insert.mockResolvedValue({ error: null });
  mocks.updateEq.mockResolvedValue({ error: null });
  mocks.fulfilPayment.mockResolvedValue(true);
  mocks.reconcilePayoutTransfer.mockResolvedValue(true);
});

describe("Paystack webhook as a shared hub subscriber", () => {
  it("accepts a valid x-hub-signature and fulfils the payment", async () => {
    const response = await POST(request({ "x-hub-signature": hubHeader() }));

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ received: true });
    expect(mocks.fulfilPayment).toHaveBeenCalledWith({
      event: "charge.success",
      data: { id: 123, reference: "FLP-1", status: "success", amount: 1000 },
    });
    expect(mocks.insert).toHaveBeenCalledTimes(1);
  });

  it("rejects an invalid or stale x-hub-signature before writing", async () => {
    const response = await POST(
      request({
        "x-hub-signature": hubHeader(
          "hub_secret",
          Date.now() - 6 * 60 * 1000,
        ),
      }),
    );

    expect(response.status).toBe(401);
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
    expect(mocks.fulfilPayment).not.toHaveBeenCalled();
  });

  it("still accepts a direct Paystack signature when the hub is not used", async () => {
    const response = await POST(
      request({ "x-paystack-signature": paystackHeader() }),
    );

    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({ received: true });
    expect(mocks.fulfilPayment).toHaveBeenCalledTimes(1);
  });

  it("reconciles transfer.success, transfer.failed and transfer.reversed through the ledger", async () => {
    for (const event of ["transfer.success", "transfer.failed", "transfer.reversed"]) {
      const raw = JSON.stringify({
        event,
        data: {
          id: `${event}-1`,
          reference: "sld-payout-pay_seller_pay-1",
          transfer_code: "TRF-1",
          status: "success",
        },
      });
      const response = await POST(
        request({ "x-paystack-signature": paystackHeader("sk_test", raw) }, raw),
      );

      expect(response.status).toBe(200);
      expect(mocks.reconcilePayoutTransfer).toHaveBeenLastCalledWith({
        event,
        transferCode: "TRF-1",
        reference: "sld-payout-pay_seller_pay-1",
      });
    }
  });
});
