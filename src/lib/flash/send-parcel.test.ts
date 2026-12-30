import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  client: null as unknown,
  inserted: [] as Record<string, unknown>[],
  updates: [] as Record<string, unknown>[],
  createDispatchJob: vi.fn(),
  notifyPurchaseConfirmed: vi.fn(),
  startCheckout: vi.fn(),
  revalidatePath: vi.fn(),
  paystackConfigured: false,
  settings: {
    goodsCommissionBps: 300,
    selfDeliveryGoodsCommissionBps: 500,
    deliveryCommissionBps: 500,
    payoutHoldHours: 48,
    freeEventAttendeeFeePesewas: 100,
    ridePerKmPesewas: 100,
    parcelPerKmPesewas: 100,
    deliveryPerKmPesewas: 200,
    deliveryBaseKm: 3,
  },
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/auth/server", () => ({
  currentUserId: async () => "user-1",
  currentClerkIdentity: async () => ({ email: "sender@example.com", name: "Sender" }),
}));
vi.mock("@/lib/env", () => ({
  getEnv: () => ({
    dispatchAppId: "app-1",
    dispatchBaseUrl: "https://dispatch.test",
    dispatchApiKey: "key",
  }),
  hasDatabaseAdminEnv: () => true,
}));
vi.mock("@/lib/dispatch/client", () => ({
  cancelDispatchJob: vi.fn(),
  createDispatchJob: mocks.createDispatchJob,
  dispatchConfigured: () => true,
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => mocks.client }));
vi.mock("@/lib/notifications/service", () => ({
  notifyCompletion: vi.fn(),
  notifyManagerNewSale: vi.fn(),
  notifyPurchaseConfirmed: mocks.notifyPurchaseConfirmed,
  notifyVendorNewOrder: vi.fn(),
}));
vi.mock("@/lib/payments/service", () => ({
  confirmDelivery: vi.fn(),
  recordCashCommission: vi.fn(),
  startCheckout: mocks.startCheckout,
}));
vi.mock("@/lib/payments/paystack", () => ({
  paystackConfigured: () => mocks.paystackConfigured,
}));
vi.mock("@/lib/payments/commission", () => ({
  computeTicketCommission: vi.fn(),
  platformSettings: async () => mocks.settings,
}));
vi.mock("./profile", () => ({
  ensureProfile: async () => ({ name: "Sender", email: "sender@example.com" }),
}));

import { sendParcel } from "./actions";

function clientWithParcels() {
  return {
    from(table: string) {
      if (table === "parcels") {
        return {
          insert: async (row: Record<string, unknown>) => {
            mocks.inserted.push(row);
            return { error: null };
          },
          update: (patch: Record<string, unknown>) => ({
            eq: async () => {
              mocks.updates.push(patch);
              return { error: null };
            },
          }),
        };
      }

      throw new Error(`unexpected table ${table}`);
    },
  };
}

function photonResponse(lat: number, lng: number) {
  return {
    ok: true,
    json: async () => ({
      features: [{ geometry: { coordinates: [lng, lat] } }],
    }),
  };
}

const PICKUP = { lat: 10.0623, lng: -2.5054 };
const DROPOFF = { lat: 10.1523, lng: -2.5054 };

const INPUT = {
  parcelType: "documents",
  parcelSize: "small" as const,
  quantity: 2,
  pickup: "Oxford Street",
  dropoff: "Labadi Beach",
  pickupPoint: { lat: 10.9, lng: -1.9 },
  dropoffPoint: { lat: 10.95, lng: -1.95 },
  distanceKm: 0.1,
  durationMinutes: 1,
  recipient: "Ama",
  phone: "0200000000",
  details: "Passport",
  scheduledFor: null,
  paymentMethod: "pod" as const,
};

beforeEach(() => {
  mocks.client = clientWithParcels();
  mocks.inserted = [];
  mocks.updates = [];
  mocks.paystackConfigured = false;
  mocks.createDispatchJob.mockReset();
  mocks.notifyPurchaseConfirmed.mockReset();
  mocks.startCheckout.mockReset();
  mocks.revalidatePath.mockReset();
  mocks.createDispatchJob.mockResolvedValue({
    jobId: "job-1",
    status: "unassigned",
    requestType: "parcel",
    fare: 20,
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const query = new URL(url).searchParams.get("q") ?? "";
      return query.includes("Labadi")
        ? photonResponse(DROPOFF.lat, DROPOFF.lng)
        : photonResponse(PICKUP.lat, PICKUP.lng);
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

describe("sendParcel pricing and dispatch", () => {
  it("charges from server-geocoded addresses and ignores client points and distance", async () => {
    const result = await sendParcel(INPUT);

    expect(result).toMatchObject({ ok: true, data: { price: 20, etaMinutes: 33 } });
    expect(mocks.inserted[0]).toMatchObject({
      parcel_type: "Documents",
      parcel_size: "small",
      quantity: 2,
      price: 20,
      distance_km: 10,
    });
    expect(mocks.notifyPurchaseConfirmed).toHaveBeenCalledWith(
      expect.objectContaining({ total: 20 }),
    );
    expect(mocks.createDispatchJob).toHaveBeenCalledWith(
      expect.objectContaining({
        requestType: "parcel",
        parcelTier: "small",
        pickup: expect.objectContaining({ lat: PICKUP.lat, lng: PICKUP.lng }),
        dropoff: expect.objectContaining({ lat: DROPOFF.lat, lng: DROPOFF.lng }),
      }),
    );
  });

  it("refuses to quote a parcel when the server cannot geocode the route", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => ({ features: [] }) })),
    );

    const result = await sendParcel(INPUT);

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/could not find/i);
    expect(mocks.inserted).toEqual([]);
    expect(mocks.createDispatchJob).not.toHaveBeenCalled();
  });

  it("does not start checkout when dispatch handoff fails and reports nothing was charged", async () => {
    mocks.paystackConfigured = true;
    mocks.createDispatchJob.mockRejectedValue(new Error("engine down"));
    mocks.startCheckout.mockResolvedValue({
      reference: "PAY-1",
      checkoutUrl: "https://checkout.paystack.test/abc",
      accessCode: "acc",
      amountPesewas: 2000,
      email: "sender@example.com",
      demo: false,
    });

    const result = await sendParcel({ ...INPUT, paymentMethod: "momo" });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("Nothing was charged.");
    expect(mocks.startCheckout).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual(
      expect.objectContaining({ status: "cancelled" }),
    );
  });
});
