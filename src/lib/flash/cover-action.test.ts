import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  client: null as unknown,
  updates: [] as Record<string, unknown>[],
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
  currentUserId: async () => "user-1",
  currentClerkIdentity: async () => null,
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => state.client }));
vi.mock("@/lib/media/cloudinary", () => ({
  destroyImage: async () => {},
  commitImageWrite: async ({ write }: { write: () => Promise<unknown> }) => write(),
}));
vi.mock("./ownership", () => ({ assertSellerOwns: () => {} }));

import { updateCover } from "./actions";

const OWNED = "https://res.cloudinary.com/flash-test/image/upload/flash/user-1/cover/kitchen.webp";
const FOREIGN = "https://res.cloudinary.com/flash-test/image/upload/flash/user-2/cover/kitchen.webp";

function kitchenClient(imageSrc: string, archivedBusiness = false) {
  return {
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data:
              table === "businesses"
                ? {
                    archived_at: archivedBusiness ? "2026-12-28T10:00:00.000Z" : null,
                  }
                : {
                    id: "rst-1",
                    seller_user_id: "user-1",
                    owner_user_id: "user-1",
                    image_src: imageSrc,
                    business_id: "biz-1",
                  },
            error: null,
          }),
        }),
      }),
      update: (payload: Record<string, unknown>) => ({
        eq: async () => {
          state.updates.push(payload);
          return { error: null };
        },
      }),
    }),
  };
}

beforeEach(() => {
  state.client = null;
  state.updates = [];
});

describe("updateCover seller image policy", () => {
  it("refuses a catalogue cover", async () => {
    const result = await updateCover({
      restaurantId: "rst-1",
      imageSrc: "/assets/images/cover-jollof.jpg",
    });

    expect(result).toEqual({ ok: false, error: "Upload a photo before saving." });
  });

  it("refuses another account's upload", async () => {
    const result = await updateCover({ restaurantId: "rst-1", imageSrc: FOREIGN });

    expect(result).toEqual({ ok: false, error: "Upload a photo before saving." });
  });

  it("replaces a legacy stock cover with an owned upload", async () => {
    state.client = kitchenClient("/assets/images/cover-jollof.jpg");

    const result = await updateCover({ restaurantId: "rst-1", imageSrc: OWNED });

    expect(result).toEqual({ ok: true, data: { imageSrc: OWNED } });
    expect(state.updates).toEqual([{ image_src: OWNED, image_alt: "Kitchen photo" }]);
  });

  it("refuses to change the cover of an archived business", async () => {
    state.client = kitchenClient("/assets/images/cover-jollof.jpg", true);

    const result = await updateCover({ restaurantId: "rst-1", imageSrc: OWNED });

    expect(result).toEqual({ ok: false, error: "That kitchen is no longer available." });
    expect(state.updates).toEqual([]);
  });
});
