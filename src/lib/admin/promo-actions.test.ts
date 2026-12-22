import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  createAdminClient: vi.fn(),
  revalidatePath: vi.fn(),
  destroy: vi.fn(),
  config: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/admin/auth", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: mocks.createAdminClient,
}));
vi.mock("cloudinary", () => ({
  v2: {
    config: mocks.config,
    uploader: { destroy: mocks.destroy },
  },
}));
vi.mock("@/lib/env", () => ({
  getEnv: () => ({
    cloudinaryCloudName: "flash-test",
    cloudinaryApiKey: "key",
    cloudinaryApiSecret: "secret",
    cloudinaryFolder: "flash",
  }),
  hasCloudinaryEnv: () => true,
}));

import {
  createPromoBanner,
  deletePromoBanner,
  updatePromoBanner,
} from "./promo-actions";
import type { PromoBannerInput } from "@/lib/flash/promo-banners";

type FakeState = {
  existing?: { image_public_id: string | null } | null;
  readError?: { message: string } | null;
  writeError?: { message: string } | null;
  inserted: Record<string, unknown>[];
  updated: Record<string, unknown>[];
  deleted: string[];
  selectedIds: string[];
};

function makeClient(state: FakeState) {
  return {
    from(table: string) {
      expect(table).toBe("promo_banners");
      return {
        insert(row: Record<string, unknown>) {
          if (state.writeError) return Promise.resolve({ error: state.writeError });
          state.inserted.push(row);
          return Promise.resolve({ error: null });
        },
        update(row: Record<string, unknown>) {
          return {
            eq(_column: string, id: string) {
              state.updated.push({ id, ...row });
              if (state.writeError) return Promise.resolve({ error: state.writeError });
              return Promise.resolve({ error: null });
            },
          };
        },
        delete() {
          return {
            eq(_column: string, id: string) {
              state.deleted.push(id);
              if (state.writeError) return Promise.resolve({ error: state.writeError });
              return Promise.resolve({ error: null });
            },
          };
        },
        select() {
          return {
            eq(_column: string, id: string) {
              state.selectedIds.push(id);
              return {
                maybeSingle() {
                  return Promise.resolve({
                    data: state.existing ?? null,
                    error: state.readError ?? null,
                  });
                },
              };
            },
          };
        },
      };
    },
  };
}

function setup(overrides: Partial<FakeState> = {}) {
  const state: FakeState = {
    existing: null,
    readError: null,
    writeError: null,
    inserted: [],
    updated: [],
    deleted: [],
    selectedIds: [],
    ...overrides,
  };
  mocks.createAdminClient.mockReturnValue(makeClient(state));
  return state;
}

function ownedUrl(publicId: string, owner = "admin-1"): string {
  return `https://res.cloudinary.com/flash-test/image/upload/v123/flash/${owner}/promo/${publicId}.webp`;
}

function input(overrides: Partial<PromoBannerInput> = {}): PromoBannerInput {
  return {
    category: "app",
    title: "One app for Wa",
    body: "Tickets, food, rides and parcels in one place.",
    ctaLabel: "See ScalDive in Wa",
    ctaHref: "/wa",
    imageSrc: null,
    imageAlt: null,
    imagePublicId: null,
    active: true,
    position: 0,
    startsAt: null,
    endsAt: null,
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireAdmin.mockResolvedValue({ id: "admin-1", role: "admin" });
  mocks.destroy.mockResolvedValue(undefined);
});

describe("access and validation", () => {
  it("refuses non-admins before validation or any database call", async () => {
    mocks.requireAdmin.mockResolvedValue(null);
    const state = setup();

    const result = await createPromoBanner(input({ title: "" }));

    expect(result).toEqual({ ok: false, error: "You do not have access to this action." });
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
    expect(state.inserted).toEqual([]);
  });

  it("returns the validation error before touching the database", async () => {
    setup();

    const result = await createPromoBanner(input({ ctaHref: "javascript:alert(1)" }));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/CTA link/);
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });

  it("rejects a catalogue or another admin's image URL and ignores the client public id", async () => {
    setup();

    const local = await createPromoBanner(
      input({ imageSrc: "/assets/images/placeholder.jpg", imageAlt: "A banner" }),
    );
    const foreign = await createPromoBanner(
      input({
        imageSrc: ownedUrl("mine", "someone-else"),
        imageAlt: "A banner",
        imagePublicId: "flash/someone-else/promo/mine",
      }),
    );

    expect(local.ok).toBe(false);
    expect(foreign.ok).toBe(false);
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });

  it("fails closed when the database is not configured", async () => {
    mocks.createAdminClient.mockReturnValue(null);

    const result = await createPromoBanner(input());

    expect(result).toEqual({
      ok: false,
      error: "The banner could not be saved because the database is not connected.",
    });
  });
});

describe("createPromoBanner", () => {
  it("inserts a banner with a minted id and the public id derived from the owned image", async () => {
    const state = setup();
    const imageSrc = ownedUrl("fresh");

    const result = await createPromoBanner(
      input({
        title: "  One app for Wa  ",
        imageSrc,
        imageAlt: "ScalDive flyer",
        imagePublicId: "flash/admin-1/promo/forged",
        position: 2,
        startsAt: "2026-12-22T00:00:00.000Z",
      }),
    );

    expect(result).toEqual({ ok: true });
    expect(state.inserted).toHaveLength(1);
    const row = state.inserted[0];
    expect(String(row.id)).toMatch(/^bnr-/);
    expect(row).toMatchObject({
      category: "app",
      title: "One app for Wa",
      cta_label: "See ScalDive in Wa",
      cta_href: "/wa",
      image_src: imageSrc,
      image_alt: "ScalDive flyer",
      image_public_id: "flash/admin-1/promo/fresh",
      active: true,
      position: 2,
      starts_at: "2026-12-22T00:00:00.000Z",
      ends_at: null,
    });
    expect(mocks.destroy).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin/banners");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("destroys the fresh image and does not revalidate when the insert fails", async () => {
    const state = setup({ writeError: { message: "insert failed" } });
    const imageSrc = ownedUrl("fresh");

    const result = await createPromoBanner(
      input({ imageSrc, imageAlt: "ScalDive flyer" }),
    );

    expect(result).toEqual({ ok: false, error: "The banner could not be saved." });
    expect(mocks.destroy).toHaveBeenCalledWith("flash/admin-1/promo/fresh", {
      invalidate: true,
    });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
    expect(state.inserted).toEqual([]);
  });
});

describe("updatePromoBanner", () => {
  it("updates without destroying an unchanged image", async () => {
    const state = setup({ existing: { image_public_id: "flash/admin-1/promo/same" } });
    const imageSrc = ownedUrl("same");

    const result = await updatePromoBanner(
      "bnr-1",
      input({ imageSrc, imageAlt: "ScalDive flyer", title: "New title" }),
    );

    expect(result).toEqual({ ok: true });
    expect(state.selectedIds).toEqual(["bnr-1"]);
    expect(state.updated).toHaveLength(1);
    expect(state.updated[0]).toMatchObject({
      id: "bnr-1",
      title: "New title",
      image_public_id: "flash/admin-1/promo/same",
    });
    expect(mocks.destroy).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin/banners");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("destroys the old image after a successful replacement", async () => {
    const state = setup({ existing: { image_public_id: "flash/admin-1/promo/old" } });
    const imageSrc = ownedUrl("new");

    const result = await updatePromoBanner(
      "bnr-1",
      input({ imageSrc, imageAlt: "New flyer" }),
    );

    expect(result).toEqual({ ok: true });
    expect(state.updated[0]).toMatchObject({ image_public_id: "flash/admin-1/promo/new" });
    expect(mocks.destroy).toHaveBeenCalledTimes(1);
    expect(mocks.destroy).toHaveBeenCalledWith("flash/admin-1/promo/old", {
      invalidate: true,
    });
  });

  it("removes the stored image from Cloudinary when the image is cleared", async () => {
    const state = setup({ existing: { image_public_id: "flash/admin-1/promo/old" } });

    const result = await updatePromoBanner("bnr-1", input({ imageSrc: null, imageAlt: null }));

    expect(result).toEqual({ ok: true });
    expect(state.updated[0]).toMatchObject({
      image_src: null,
      image_alt: null,
      image_public_id: null,
    });
    expect(mocks.destroy).toHaveBeenCalledWith("flash/admin-1/promo/old", {
      invalidate: true,
    });
  });

  it("destroys the fresh image and keeps the old one when the update fails", async () => {
    setup({
      existing: { image_public_id: "flash/admin-1/promo/old" },
      writeError: { message: "update failed" },
    });
    const imageSrc = ownedUrl("new");

    const result = await updatePromoBanner(
      "bnr-1",
      input({ imageSrc, imageAlt: "New flyer" }),
    );

    expect(result).toEqual({ ok: false, error: "The banner could not be saved." });
    expect(mocks.destroy).toHaveBeenCalledTimes(1);
    expect(mocks.destroy).toHaveBeenCalledWith("flash/admin-1/promo/new", {
      invalidate: true,
    });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("reports a missing banner before attempting a write", async () => {
    const state = setup({ existing: null });

    const result = await updatePromoBanner("bnr-missing", input());

    expect(result).toEqual({ ok: false, error: "That banner no longer exists." });
    expect(state.updated).toEqual([]);
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("surfaces a read failure without writing", async () => {
    const state = setup({ readError: { message: "boom" } });

    const result = await updatePromoBanner("bnr-1", input());

    expect(result).toEqual({ ok: false, error: "The banner could not be loaded." });
    expect(state.updated).toEqual([]);
  });
});

describe("deletePromoBanner", () => {
  it("deletes the row, removes its image and revalidates", async () => {
    const state = setup({ existing: { image_public_id: "flash/admin-1/promo/old" } });

    const result = await deletePromoBanner("bnr-1");

    expect(result).toEqual({ ok: true });
    expect(state.deleted).toEqual(["bnr-1"]);
    expect(mocks.destroy).toHaveBeenCalledWith("flash/admin-1/promo/old", {
      invalidate: true,
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/admin/banners");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/", "layout");
  });

  it("keeps the image and does not revalidate when the delete fails", async () => {
    const state = setup({
      existing: { image_public_id: "flash/admin-1/promo/old" },
      writeError: { message: "delete failed" },
    });

    const result = await deletePromoBanner("bnr-1");

    expect(result).toEqual({ ok: false, error: "The banner could not be deleted." });
    expect(state.deleted).toEqual(["bnr-1"]);
    expect(mocks.destroy).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("reports a missing banner without deleting", async () => {
    const state = setup({ existing: null });

    const result = await deletePromoBanner("bnr-missing");

    expect(result).toEqual({ ok: false, error: "That banner no longer exists." });
    expect(state.deleted).toEqual([]);
  });

  it("refuses non-admins", async () => {
    mocks.requireAdmin.mockResolvedValue(null);
    const state = setup();

    const result = await deletePromoBanner("bnr-1");

    expect(result).toEqual({ ok: false, error: "You do not have access to this action." });
    expect(state.deleted).toEqual([]);
  });
});
