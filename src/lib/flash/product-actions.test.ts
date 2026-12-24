import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  role: "customer" as string,
  userId: "user-1" as string | null,
  owner: "user-1",
  existingImageSrc: "" as string,
  approvedBusiness: true,
  tables: [] as string[],
  inserts: [] as { table: string; payload: Record<string, unknown> }[],
  updates: [] as { patch: Record<string, unknown>; id: string }[],
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("@/lib/env", () => ({
  getEnv: () => ({
    cloudinaryCloudName: "flash-test",
    cloudinaryFolder: "flash",
  }),
}));
vi.mock("@/lib/auth/server", () => ({
  currentRole: async () => state.role,
  currentUserId: async () => state.userId,
}));
vi.mock("./console-access", () => ({ canOpenBusinessConsole: async () => true }));
vi.mock("./repository", () => ({
  getApprovedBusiness: async (kind: string) =>
    state.approvedBusiness ? { id: "biz-1", kind, status: "approved" } : undefined,
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: {
              owner_user_id: state.owner,
              image_src: state.existingImageSrc,
              image_alt: "Existing photo",
            },
            error: null,
          }),
        }),
      }),
      insert: (payload: Record<string, unknown>) => {
        state.tables.push(table);
        state.inserts.push({ table, payload });
        return {
          select: () => ({
            single: async () => ({ data: { id: "new-id" }, error: null }),
          }),
        };
      },
      update: (patch: Record<string, unknown>) => ({
        eq: async (_column: string, id: string) => {
          state.updates.push({ patch, id });
          return { error: null };
        },
      }),
    }),
  }),
}));

import { saveProduct, unlistEvent } from "./product-actions";

beforeEach(() => {
  state.role = "customer";
  state.userId = "user-1";
  state.owner = "user-1";
  state.existingImageSrc = "" as string;
  state.approvedBusiness = true;
  state.tables = [];
  state.inserts = [];
  state.updates = [];
});

const POSTER = "https://res.cloudinary.com/flash-test/image/upload/flash/user-1/poster/poster.webp";
const OTHER_POSTER = "https://res.cloudinary.com/flash-test/image/upload/flash/user-2/poster/poster.webp";
const ADMIN_POSTER = "https://res.cloudinary.com/flash-test/image/upload/flash/admin-1/poster/poster.webp";

const values = {
  id: "evt-1",
  title: "Test event",
  venue: "Wa",
  city: "Accra",
  event_date: "2026-12-31",
  start_time: "19:00",
  end_time: "22:00",
  image_src: POSTER,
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
    state.userId = "admin-1";
    state.owner = "user-2";

    const result = await saveProduct("event", { ...values, image_src: ADMIN_POSTER });

    expect(result).toEqual({ ok: true, id: "evt-1" });
  });

  it("rejects a stock image on edit", async () => {
    const result = await saveProduct("event", {
      ...values,
      image_src: "/assets/images/event-jazz.jpg",
    });

    expect(result).toEqual({ ok: false, error: "Upload a photo before saving." });
    expect(state.updates).toEqual([]);
  });

  it("requires replacing a legacy stock image when the edit sends no upload", async () => {
    state.existingImageSrc = "/assets/images/event-jazz.jpg";

    const result = await saveProduct("event", { ...values, image_src: "" });

    expect(result).toEqual({ ok: false, error: "Upload a photo before saving." });
    expect(state.updates).toEqual([]);
  });

  it("lets an owner retain their existing owned upload", async () => {
    state.existingImageSrc = POSTER;

    const result = await saveProduct("event", { ...values, image_src: "" });

    expect(result).toEqual({ ok: true, id: "evt-1" });
    expect(state.updates[0].patch.image_src).toBe(POSTER);
  });

  it("does not let an owner retain another seller's upload", async () => {
    state.existingImageSrc = OTHER_POSTER;

    const result = await saveProduct("event", { ...values, image_src: "" });

    expect(result).toEqual({ ok: false, error: "Upload a photo before saving." });
  });

  it("requires a real city when saving a product", async () => {
    const result = await saveProduct("event", { ...values, city: "" });

    expect(result).toEqual({ ok: false, error: "Tell customers which city this is in." });
    expect(state.updates).toEqual([]);
  });

  it("requires an approved business before a seller can publish a new product", async () => {
    state.approvedBusiness = false;

    const result = await saveProduct("event", { ...values, id: "" });

    expect(result).toEqual({
      ok: false,
      error: "Your application is not approved yet, so you cannot publish yet.",
    });
    expect(state.inserts).toEqual([]);
  });

  it("creates an event with its city and approved business", async () => {
    const result = await saveProduct("event", { ...values, id: "" });

    expect(result).toEqual({ ok: true, id: "new-id" });
    expect(state.tables).toEqual(["events"]);
    expect(state.inserts).toHaveLength(1);
    expect(state.inserts[0].payload).toMatchObject({
      title: "Test event",
      city: "Accra",
      business_id: "biz-1",
      owner_user_id: "user-1",
    });
  });

  it("creates a kitchen with its city and approved business", async () => {
    const result = await saveProduct("restaurant", {
      name: "Test kitchen",
      tagline: "Home cooking",
      cuisine: "Ghanaian",
      neighbourhood: "Osu",
      city: "Accra",
      delivery_fee: 10,
      eta_minutes: 30,
      distance_km: 1,
      image_src: POSTER,
    });

    expect(result).toEqual({ ok: true, id: "new-id" });
    expect(state.tables).toEqual(["restaurants"]);
    expect(state.inserts[0].payload).toMatchObject({
      name: "Test kitchen",
      neighbourhood: "Osu",
      city: "Accra",
      business_id: "biz-1",
      owner_user_id: "user-1",
    });
  });
});

describe("unlistEvent", () => {
  it("unlists an event that still carries a legacy stock poster", async () => {
    state.existingImageSrc = "/assets/images/event-jazz.jpg";

    const result = await unlistEvent({ eventId: "evt-1" });

    expect(result).toEqual({ ok: true, id: "evt-1" });
    expect(state.updates).toHaveLength(1);
    expect(state.updates[0].id).toBe("evt-1");
    expect(state.updates[0].patch).toMatchObject({ trending: false, live: false });
    expect(state.updates[0].patch).not.toHaveProperty("image_src");
    expect(state.updates[0].patch).not.toHaveProperty("image_alt");
  });

  it("still refuses to unlist someone else's event", async () => {
    state.owner = "user-2";

    const result = await unlistEvent({ eventId: "evt-1" });

    expect(result).toEqual({ ok: false, error: "Not your product." });
    expect(state.updates).toEqual([]);
  });
});
