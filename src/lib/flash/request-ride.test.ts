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
  currentClerkIdentity: async () => ({ email: "rider@example.com", name: "Rider" }),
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
  ensureProfile: async () => ({ name: "Rider", email: "rider@example.com" }),
}));

import { quoteTrip, requestRide } from "./actions";

function clientWithRideClass() {
  return {
    from(table: string) {
      if (table === "ride_classes") {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: "flash-xl",
                  name: "Minibus",
                  price: 35,
                  eta_minutes: 16,
                  seats: 30,
                },
                error: null,
              }),
            }),
          }),
        };
      }

      if (table === "rides") {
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

beforeEach(() => {
  mocks.client = clientWithRideClass();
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
    requestType: "ride",
    fare: 17,
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const query = new URL(url).searchParams.get("q") ?? "";
      return query.includes("Labadi") ? photonResponse(DROPOFF.lat, DROPOFF.lng) : photonResponse(PICKUP.lat, PICKUP.lng);
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

describe("quoteTrip", () => {
  it("returns the server-geocoded distance and duration for both addresses", async () => {
    const result = await quoteTrip({ pickup: "Oxford Street", dropoff: "Labadi Beach" });

    expect(result).toEqual({
      ok: true,
      data: { distanceKm: 10, durationMinutes: 24 },
    });
  });

  it("rejects empty addresses without calling the geocoder", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const result = await quoteTrip({ pickup: " ", dropoff: "Labadi Beach" });

    expect(result.ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses to quote a route when the server cannot geocode both addresses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => ({ features: [] }) })),
    );

    const result = await quoteTrip({ pickup: "Nowhere", dropoff: "Elsewhere" });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/could not find/i);
  });
});

describe("requestRide passenger fare", () => {
  it("charges the server total for every passenger from server-geocoded addresses, ignoring client points", async () => {
    const result = await requestRide({
      rideClass: "flash-xl",
      passengers: 20,
      pickup: "Oxford Street",
      dropoff: "Labadi Beach",
      pickupPoint: { lat: 10.0623, lng: -2.5054 },
      dropoffPoint: { lat: 10.0624, lng: -2.5054 },
      distanceKm: 0.1,
      durationMinutes: 1,
      phone: "0200000000",
      paymentMethod: "pod",
    });

    expect(result).toMatchObject({ ok: true, data: { price: 340 } });
    expect(mocks.inserted[0]).toMatchObject({
      ride_class: "flash-xl",
      passengers: 20,
      price: 340,
      distance_km: 10,
    });
    expect(mocks.notifyPurchaseConfirmed).toHaveBeenCalledWith(
      expect.objectContaining({ total: 340 }),
    );
    expect(mocks.createDispatchJob).toHaveBeenCalledWith(
      expect.objectContaining({
        note: "20 passengers",
        pickup: expect.objectContaining({ lat: PICKUP.lat, lng: PICKUP.lng }),
        dropoff: expect.objectContaining({ lat: DROPOFF.lat, lng: DROPOFF.lng }),
      }),
    );
  });

  it("refuses to price a trip when the server cannot geocode both addresses", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, json: async () => ({ features: [] }) })),
    );

    const result = await requestRide({
      rideClass: "flash-xl",
      passengers: 1,
      pickup: "Nowhere",
      dropoff: "Elsewhere",
      distanceKm: 1,
      phone: "0200000000",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/could not find/i);
    expect(mocks.inserted).toEqual([]);
    expect(mocks.createDispatchJob).not.toHaveBeenCalled();
  });

  it("refuses to book a ride whose server-geocoded points are too close", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => photonResponse(PICKUP.lat, PICKUP.lng)),
    );

    const result = await requestRide({
      rideClass: "flash-xl",
      passengers: 1,
      pickup: "Oxford Street",
      dropoff: "Oxford Street",
      phone: "0200000000",
    });

    expect(result.ok).toBe(false);
    expect(mocks.inserted).toEqual([]);
  });

  it("does not start checkout when dispatch handoff fails and reports the booking cancelled", async () => {
    mocks.paystackConfigured = true;
    mocks.createDispatchJob.mockRejectedValue(new Error("engine down"));
    mocks.startCheckout.mockResolvedValue({
      reference: "PAY-1",
      checkoutUrl: "https://checkout.paystack.test/abc",
      accessCode: "acc",
      amountPesewas: 3800,
      email: "rider@example.com",
      demo: false,
    });

    const result = await requestRide({
      rideClass: "flash-xl",
      passengers: 1,
      pickup: "Oxford Street",
      dropoff: "Labadi Beach",
      phone: "0200000000",
      paymentMethod: "momo",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("Nothing was charged.");
    expect(mocks.startCheckout).not.toHaveBeenCalled();
    expect(mocks.updates).toContainEqual(
      expect.objectContaining({ status: "cancelled" }),
    );
  });
});
