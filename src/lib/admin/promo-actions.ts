"use server";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/admin/auth";
import {
  validatePromoBannerInput,
  type PromoBannerDraft,
  type PromoBannerInput,
} from "@/lib/flash/promo-banners";
import type { PromoBannerRow } from "@/lib/flash/rows";
import { commitImageWrite } from "@/lib/media/cloudinary";
import { isOwnedCloudinaryUrl, publicIdFromUrl } from "@/lib/media/url";
import { createAdminClient } from "@/lib/supabase/admin";

export type PromoActionResult = { ok: true } | { ok: false; error: string };

const ACCESS_ERROR = "You do not have access to this action.";
const DB_ERROR = "The banner could not be saved because the database is not connected.";
const DELETE_DB_ERROR = "The banner could not be deleted because the database is not connected.";

function revalidatePromoSurfaces() {
  revalidatePath("/admin/banners");
  revalidatePath("/", "layout");
}

function bannerFields(draft: PromoBannerDraft, imagePublicId: string | null) {
  return {
    category: draft.category,
    title: draft.title,
    body: draft.body,
    cta_label: draft.ctaLabel,
    cta_href: draft.ctaHref,
    image_src: draft.imageSrc,
    image_alt: draft.imageAlt,
    image_public_id: imagePublicId,
    active: draft.active,
    position: draft.position,
    starts_at: draft.startsAt,
    ends_at: draft.endsAt,
  };
}

async function checkedImagePublicId(
  draft: PromoBannerDraft,
  adminId: string,
): Promise<{ ok: true; publicId: string | null } | { ok: false; error: string }> {
  if (!draft.imageSrc) return { ok: true, publicId: null };

  if (!isOwnedCloudinaryUrl(draft.imageSrc, adminId)) {
    return {
      ok: false,
      error: "Banner images must be uploaded from this admin editor.",
    };
  }

  const publicId = publicIdFromUrl(draft.imageSrc);
  if (!publicId) {
    return { ok: false, error: "Banner images must be uploaded from this admin editor." };
  }

  return { ok: true, publicId };
}

export async function createPromoBanner(input: PromoBannerInput): Promise<PromoActionResult> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, error: ACCESS_ERROR };

  const validation = validatePromoBannerInput(input);
  if (!validation.ok) return { ok: false, error: validation.error };
  const draft = validation.value;

  const image = await checkedImagePublicId(draft, admin.id);
  if (!image.ok) return { ok: false, error: image.error };

  const client = createAdminClient();
  if (!client) return { ok: false, error: DB_ERROR };

  const now = new Date().toISOString();
  const row: PromoBannerRow = {
    id: `bnr-${randomUUID()}`,
    ...bannerFields(draft, image.publicId),
    created_at: now,
    updated_at: now,
  };

  try {
    await commitImageWrite({
      newPublicId: image.publicId,
      uploadedPublicId: image.publicId,
      write: async () => {
        const { error } = await client.from("promo_banners").insert(row);
        if (error) throw error;
      },
    });
  } catch {
    return { ok: false, error: "The banner could not be saved." };
  }

  revalidatePromoSurfaces();
  return { ok: true };
}

export async function updatePromoBanner(
  id: string,
  input: PromoBannerInput,
): Promise<PromoActionResult> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, error: ACCESS_ERROR };

  const validation = validatePromoBannerInput(input);
  if (!validation.ok) return { ok: false, error: validation.error };
  const draft = validation.value;

  const image = await checkedImagePublicId(draft, admin.id);
  if (!image.ok) return { ok: false, error: image.error };

  const client = createAdminClient();
  if (!client) return { ok: false, error: DB_ERROR };

  const { data: existing, error: readError } = await client
    .from("promo_banners")
    .select("image_public_id")
    .eq("id", id)
    .maybeSingle();

  if (readError) return { ok: false, error: "The banner could not be loaded." };
  if (!existing) return { ok: false, error: "That banner no longer exists." };

  const previousPublicId =
    (existing as { image_public_id: string | null }).image_public_id ?? null;
  const replacingImage =
    Boolean(image.publicId) && image.publicId !== previousPublicId;

  try {
    await commitImageWrite({
      newPublicId: image.publicId,
      uploadedPublicId: replacingImage ? image.publicId : null,
      previousPublicId,
      write: async () => {
        const { error } = await client
          .from("promo_banners")
          .update({
            ...bannerFields(draft, image.publicId),
            updated_at: new Date().toISOString(),
          })
          .eq("id", id);
        if (error) throw error;
      },
    });
  } catch {
    return { ok: false, error: "The banner could not be saved." };
  }

  revalidatePromoSurfaces();
  return { ok: true };
}

export async function deletePromoBanner(id: string): Promise<PromoActionResult> {
  const admin = await requireAdmin();
  if (!admin) return { ok: false, error: ACCESS_ERROR };

  const client = createAdminClient();
  if (!client) return { ok: false, error: DELETE_DB_ERROR };

  const { data: existing, error: readError } = await client
    .from("promo_banners")
    .select("image_public_id")
    .eq("id", id)
    .maybeSingle();

  if (readError) return { ok: false, error: "The banner could not be loaded." };
  if (!existing) return { ok: false, error: "That banner no longer exists." };

  const previousPublicId =
    (existing as { image_public_id: string | null }).image_public_id ?? null;

  try {
    await commitImageWrite({
      newPublicId: null,
      previousPublicId,
      write: async () => {
        const { error } = await client.from("promo_banners").delete().eq("id", id);
        if (error) throw error;
      },
    });
  } catch {
    return { ok: false, error: "The banner could not be deleted." };
  }

  revalidatePromoSurfaces();
  return { ok: true };
}
