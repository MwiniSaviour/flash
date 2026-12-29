import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  client: null as unknown,
  updates: [] as Record<string, unknown>[],
  commits: [] as {
    newPublicId: string | null;
    uploadedPublicId?: string | null;
    previousPublicId?: string | null;
  }[],
  revalidated: [] as string[],
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => {
    state.revalidated.push(path);
  },
}));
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
  commitImageWrite: async ({
    write,
    ...input
  }: {
    write: () => Promise<unknown>;
    newPublicId: string | null;
    uploadedPublicId?: string | null;
    previousPublicId?: string | null;
  }) => {
    state.commits.push(input);
    return write();
  },
}));
vi.mock("./ownership", () => ({ assertSellerOwns: () => {} }));

import { updateCover } from "./actions";

const OWNED = "https://res.cloudinary.com/flash-test/image/upload/flash/user-1/cover/kitchen.webp";
const PREVIOUS_OWNED =
  "https://res.cloudinary.com/flash-test/image/upload/flash/user-1/cover/old-kitchen.webp";
const SHARED =
  "https://res.cloudinary.com/flash-test/image/upload/flash/products/t1odx4ljlmz5kzpve4cx.webp";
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
                    slug: "ama-kitchen",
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
  state.commits = [];
  state.revalidated = [];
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

  it("does not destroy a shared catalogue cover when replacing it", async () => {
    state.client = kitchenClient(SHARED);

    const result = await updateCover({ restaurantId: "rst-1", imageSrc: OWNED });

    expect(result).toEqual({ ok: true, data: { imageSrc: OWNED } });
    expect(state.commits).toHaveLength(1);
    expect(state.commits[0].previousPublicId).toBeNull();
  });

  it("replaces the previous owned cover after the write succeeds", async () => {
    state.client = kitchenClient(PREVIOUS_OWNED);

    const result = await updateCover({ restaurantId: "rst-1", imageSrc: OWNED });

    expect(result).toEqual({ ok: true, data: { imageSrc: OWNED } });
    expect(state.commits).toHaveLength(1);
    expect(state.commits[0].previousPublicId).toBe("flash/user-1/cover/old-kitchen");
  });

  it("refreshes the storefront and public kitchen after changing the cover", async () => {
    state.client = kitchenClient(PREVIOUS_OWNED);

    const result = await updateCover({ restaurantId: "rst-1", imageSrc: OWNED });

    expect(result).toEqual({ ok: true, data: { imageSrc: OWNED } });
    expect(state.revalidated).toContain("/dashboard/restaurant/biz-1/storefront");
    expect(state.revalidated).toContain("/food/ama-kitchen");
  });
});
