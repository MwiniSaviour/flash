import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  role: "customer" as string,
  userId: "user-1" as string | null,
  owner: "user-1",
  updates: [] as { patch: Record<string, unknown>; id: string }[],
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/auth/server", () => ({
  currentRole: async () => state.role,
  currentUserId: async () => state.userId,
}));
vi.mock("./console-access", () => ({ canOpenBusinessConsole: async () => true }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { owner_user_id: state.owner },
            error: null,
          }),
        }),
      }),
      update: (patch: Record<string, unknown>) => ({
        eq: async (_column: string, id: string) => {
          state.updates.push({ patch, id });
          return { error: null };
        },
      }),
    }),
  }),
}));

import { saveProduct } from "./product-actions";

beforeEach(() => {
  state.role = "customer";
  state.userId = "user-1";
  state.owner = "user-1";
  state.updates = [];
});

const values = {
  id: "evt-1",
  title: "Test event",
  venue: "Wa",
  event_date: "2026-12-31",
  start_time: "19:00",
  end_time: "22:00",
};

describe("saveProduct", () => {
  it("lets a business owner edit their product before the Clerk role refreshes", async () => {
    const result = await saveProduct("event", values);

    expect(result).toEqual({ ok: true, id: "evt-1" });
    expect(state.updates).toHaveLength(1);
  });

  it("still rejects a customer editing someone else's product", async () => {
    state.owner = "user-2";

    const result = await saveProduct("event", values);

    expect(result).toEqual({ ok: false, error: "Not your product." });
    expect(state.updates).toEqual([]);
  });

  it("lets an admin edit any product", async () => {
    state.role = "admin";
    state.owner = "user-2";

    const result = await saveProduct("event", values);

    expect(result).toEqual({ ok: true, id: "evt-1" });
  });
});
