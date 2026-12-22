import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  secretConfigured: true,
  metadata: {} as Record<string, unknown>,
  updates: [] as { userId: string; publicMetadata: Record<string, unknown> }[],
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  getEnv: () => ({
    clerkPublishableKey: "pk_test_example",
    clerkSecretKey: state.secretConfigured ? "sk_test_example" : null,
  }),
}));
vi.mock("@clerk/nextjs/server", () => ({
  auth: async () => ({ userId: "user-1", sessionClaims: null }),
  currentUser: async () => null,
  clerkClient: async () => ({
    users: {
      getUser: async () => ({ publicMetadata: { ...state.metadata } }),
      updateUserMetadata: async (userId: string, payload: { publicMetadata: Record<string, unknown> }) => {
        state.updates.push({ userId, publicMetadata: payload.publicMetadata });
      },
    },
  }),
}));

import { grantBusinessOwnerRole } from "./server";

beforeEach(() => {
  state.secretConfigured = true;
  state.metadata = {};
  state.updates = [];
});

describe("grantBusinessOwnerRole", () => {
  it("promotes a customer and preserves unrelated metadata", async () => {
    state.metadata = { role: "customer", plan: "pro" };

    await grantBusinessOwnerRole("user-1");

    expect(state.updates).toEqual([
      { userId: "user-1", publicMetadata: { role: "business_owner", plan: "pro" } },
    ]);
  });

  it("does not demote an admin", async () => {
    state.metadata = { role: "admin" };

    await grantBusinessOwnerRole("user-1");

    expect(state.updates).toEqual([]);
  });

  it("leaves an existing business role alone", async () => {
    state.metadata = { role: "seller" };

    await grantBusinessOwnerRole("user-1");

    expect(state.updates).toEqual([]);
  });

  it("does nothing without a Clerk secret", async () => {
    state.secretConfigured = false;
    state.metadata = { role: "customer" };

    await grantBusinessOwnerRole("user-1");

    expect(state.updates).toEqual([]);
  });
});
