import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ role: "customer" as string }));
const admin = vi.hoisted(() => ({
  createAdminClient: vi.fn<() => unknown>(() => null),
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: admin.createAdminClient,
}));
vi.mock("@/lib/auth/server", () => ({
  currentRole: async () => session.role,
  currentUserId: async () => "usr-saviour-mwini",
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

import { isBusinessAccount } from "./repository";

function approvedBusinessClient() {
  const limit = vi.fn(async () => ({ data: [{ id: "biz-auntie-muni" }], error: null }));
  const eqStatus = vi.fn(() => ({ limit }));
  const eqUser = vi.fn(() => ({ eq: eqStatus }));
  const select = vi.fn(() => ({ eq: eqUser }));
  const from = vi.fn(() => ({ select }));
  return { client: { from }, from };
}

beforeEach(() => {
  session.role = "customer";
  admin.createAdminClient.mockReset();
  admin.createAdminClient.mockReturnValue(null);
});

describe("isBusinessAccount", () => {
  it.each(["admin", "customer"] as const)("lets %s accounts order", async (role) => {
    session.role = role;

    await expect(isBusinessAccount()).resolves.toBe(false);
  });

  it.each(["business_owner", "seller"] as const)(
    "keeps %s accounts out of customer ordering",
    async (role) => {
      session.role = role;

      await expect(isBusinessAccount()).resolves.toBe(true);
    },
  );

  it("does not treat the demo account as a business because legacy rows name it owner", async () => {
    const { client, from } = approvedBusinessClient();
    admin.createAdminClient.mockReturnValue(client);

    await expect(isBusinessAccount()).resolves.toBe(false);
    expect(from).not.toHaveBeenCalled();
  });
});
