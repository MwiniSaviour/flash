import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  role: "customer" as string,
  userId: "user-1" as string | null,
  owner: "user-1",
  existingImageSrc: "" as string,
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
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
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
  state.updates = [];
});

const POSTER = "https://res.cloudinary.com/flash-test/image/upload/flash/user-1/poster/poster.webp";
const OTHER_POSTER = "https://res.cloudinary.com/flash-test/image/upload/flash/user-2/poster/poster.webp";
const ADMIN_POSTER = "https://res.cloudinary.com/flash-test/image/upload/flash/admin-1/poster/poster.webp";

const values = {
  id: "evt-1",
  title: "Test event",
  venue: "Wa",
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
