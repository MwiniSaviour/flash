import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  business: null as { id: string; archived_at: string | null } | null,
  updates: [] as Record<string, unknown>[],
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/admin/auth", () => ({
  requireAdmin: async () => ({ email: "admin@example.test" }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: state.business, error: null }),
        }),
      }),
      update: (payload: Record<string, unknown>) => {
        if (table === "businesses") state.updates.push(payload);
        return { eq: async () => ({ error: null }) };
      },
    }),
  }),
}));
vi.mock("@/lib/flash/admin-repository", () => ({
  reassignRideDriver: async () => ({ ok: true }),
}));

import { decideApplication } from "./actions";

beforeEach(() => {
  state.business = { id: "biz-1", archived_at: null };
  state.updates = [];
});

describe("decideApplication", () => {
  it("refuses to decide an archived business application", async () => {
    state.business = { id: "biz-1", archived_at: "2026-12-28T10:00:00.000Z" };

    const result = await decideApplication("biz-1", "approved");

    expect(result).toEqual({ ok: false, error: "That business is no longer active." });
    expect(state.updates).toEqual([]);
  });

  it("approves an active application", async () => {
    const result = await decideApplication("biz-1", "approved");

    expect(result).toEqual({ ok: true });
    expect(state.updates).toEqual([
      { status: "approved", decided_at: expect.any(String) },
    ]);
  });
});
