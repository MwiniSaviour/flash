import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  client: null as unknown,
  inserted: [] as Record<string, unknown>[],
  updates: [] as Record<string, unknown>[],
  createDispatchJob: vi.fn(),
  notifyPurchaseConfirmed: vi.fn(),
  startCheckout: vi.fn(),
  revalidatePath: vi.fn(),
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
vi.mock("@/lib/payments/paystack", () => ({ paystackConfigured: () => false }));
vi.mock("@/lib/payments/commission", () => ({
  computeTicketCommission: vi.fn(),
  platformSettings: async () => mocks.settings,
}));
vi.mock("./profile", () => ({
  ensureProfile: async () => ({ name: "Rider", email: "rider@example.com" }),
}));

import { requestRide } from "./actions";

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

beforeEach(() => {
  mocks.client = clientWithRideClass();
  mocks.inserted = [];
  mocks.updates = [];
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
});

describe("requestRide passenger fare", () => {
  it("charges the server total for every passenger and does not let the dispatch quote undercut it", async () => {
    const result = await requestRide({
      rideClass: "flash-xl",
      passengers: 20,
      pickup: "Oxford Street",
      dropoff: "Labadi Beach",
      pickupPoint: { lat: 10.0623, lng: -2.5054 },
      dropoffPoint: { lat: 10.1523, lng: -2.5054 },
      phone: "0200000000",
      paymentMethod: "pod",
    });

    expect(result).toMatchObject({ ok: true, data: { price: 340 } });
    expect(mocks.inserted[0]).toMatchObject({
      ride_class: "flash-xl",
      passengers: 20,
      price: 340,
    });
    expect(mocks.notifyPurchaseConfirmed).toHaveBeenCalledWith(
      expect.objectContaining({ total: 340 }),
    );
    expect(mocks.createDispatchJob).toHaveBeenCalledWith(
      expect.objectContaining({ note: "20 passengers" }),
    );
  });
});
