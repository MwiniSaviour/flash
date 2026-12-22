import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  clerkEnabled: true,
  role: "customer" as string,
  userId: "user-1" as string | null,
  businesses: [] as { id: string }[],
  businessReads: 0,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  getEnv: () => ({ clerkPublishableKey: state.clerkEnabled ? "pk_test_example" : null }),
}));
vi.mock("@/lib/auth/server", () => ({
  currentRole: async () => state.role,
  currentUserId: async () => state.userId,
}));
vi.mock("./repository", () => ({
  listBusinesses: async () => {
    state.businessReads += 1;
    return state.businesses;
  },
}));

import { canOpenBusinessConsole } from "./console-access";

beforeEach(() => {
  state.clerkEnabled = true;
  state.role = "customer";
  state.userId = "user-1";
  state.businesses = [];
  state.businessReads = 0;
});

describe("canOpenBusinessConsole", () => {
  it("keeps demo mode open without Clerk", async () => {
    state.clerkEnabled = false;
    state.userId = null;

    await expect(canOpenBusinessConsole()).resolves.toBe(true);
    expect(state.businessReads).toBe(0);
  });

  it("keeps signed-out visitors out", async () => {
    state.userId = null;

    await expect(canOpenBusinessConsole()).resolves.toBe(false);
    expect(state.businessReads).toBe(0);
  });

  it.each(["admin", "business_owner", "seller"])(
    "lets a %s in without reading the database",
    async (role) => {
      state.role = role;

      await expect(canOpenBusinessConsole()).resolves.toBe(true);
      expect(state.businessReads).toBe(0);
    },
  );

  it("keeps a plain customer with no business out", async () => {
    await expect(canOpenBusinessConsole()).resolves.toBe(false);
    expect(state.businessReads).toBe(1);
  });

  it("lets an applicant whose business was created before the Clerk role refresh in", async () => {
    state.role = "customer";
    state.businesses = [{ id: "biz_1" }];

    await expect(canOpenBusinessConsole()).resolves.toBe(true);
  });
});
