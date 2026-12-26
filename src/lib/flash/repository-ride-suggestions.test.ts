import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  userId: "user-1" as string | null,
  rides: [] as Array<{ dropoff: string; status: string }>,
  filters: [] as Array<{ column: string; value: string }>,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  getEnv: () => ({
    cloudinaryCloudName: "flash-test",
    cloudinaryFolder: "flash",
  }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from(table: string) {
      if (table !== "rides") throw new Error(`unexpected table ${table}`);
      return {
        select: () => ({
          eq: (column: string, value: string) => {
            state.filters.push({ column, value });
            return {
              order: async () => ({ data: state.rides, error: null }),
            };
          },
        }),
      };
    },
  }),
}));
vi.mock("@/lib/auth/server", () => ({
  currentRole: async () => "customer",
  currentUserId: async () => state.userId,
  currentClerkIdentity: async () => null,
}));
vi.mock("@/lib/dispatch/client", () => ({
  dispatchConfigured: () => false,
  getDispatchJob: async () => null,
}));
vi.mock("@/lib/notifications/service", () => ({
  notifyCompletion: async () => {},
}));
vi.mock("@/lib/payments/service", () => ({
  releaseDriverPayoutForDispatch: async () => {},
}));

import { getFrequentRideDestinations } from "./repository";

beforeEach(() => {
  state.userId = "user-1";
  state.rides = [];
  state.filters = [];
});

describe("getFrequentRideDestinations", () => {
  it("scopes the ride query to the signed-in customer and omits places below four bookings", async () => {
    state.rides = [
      ...Array.from({ length: 3 }, () => ({ dropoff: "Labadi Beach, Accra", status: "completed" })),
      ...Array.from({ length: 4 }, () => ({ dropoff: "East Legon", status: "completed" })),
    ];

    const suggestions = await getFrequentRideDestinations();

    expect(state.filters).toEqual([{ column: "user_id", value: "user-1" }]);
    expect(suggestions).toEqual([
      { id: "ride-suggestion-1", label: "East Legon", detail: "East Legon" },
    ]);
  });

  it("returns nothing for a signed-out visitor", async () => {
    state.userId = null;

    await expect(getFrequentRideDestinations()).resolves.toEqual([]);
    expect(state.filters).toEqual([]);
  });
});
