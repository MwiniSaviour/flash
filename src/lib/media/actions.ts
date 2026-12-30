"use server";

import { requireAdmin } from "@/lib/admin/auth";
import { currentUserId } from "@/lib/auth/server";
import { hasCloudinaryEnv } from "@/lib/env";
import { destroyImage, uploadImage, type ImageUploadKind } from "@/lib/media/cloudinary";
import { MAX_IMAGE_BYTES, validateImageUpload } from "@/lib/media/validate";
import { createAdminClient } from "@/lib/supabase/admin";

import type { UploadedImage } from "./cloudinary";

/**
 * The one upload action.
 *
 * The browser hands over a File, never a credential. The server checks the
 * bytes, claims a seller quota slot against an owned approved business, signs
 * the upload to Cloudinary and returns the stored public URL. Seller photo
 * fields (cover, dish, poster) use the signed-in user's folder; admin promo
 * flyers use the admin's folder and require the admin gate.
 */

const SELLER_UPLOAD_DAILY_LIMIT = 20;

export type UploadResult =
  | { ok: true; data: UploadedImage }
  | { ok: false; error: string; demo?: boolean };

export async function uploadImageAction(
  formData: FormData,
  kind: ImageUploadKind,
  businessId?: string,
): Promise<UploadResult> {
  const promo = kind === "promo";

  if (!hasCloudinaryEnv()) {
    return {
      ok: false,
      error: promo
        ? "Cloudinary is not connected. Publish a text-led banner instead."
        : "Photo uploads are unavailable right now. A photo is required to save; try again once uploads are connected.",
      demo: true,
    };
  }

  let userId: string | null = null;
  if (promo) {
    const admin = await requireAdmin();
    if (!admin) return { ok: false, error: "Only an administrator can upload a promo flyer." };
    userId = admin.id;
  } else {
    userId = await currentUserId();
    if (!userId) return { ok: false, error: "Sign in to upload a photo." };
    if (!businessId?.trim()) {
      return { ok: false, error: "Choose your business before uploading a photo." };
    }
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Choose a photo first." };
  }

  // Refuse the oversized file before reading it into memory or calling the
  // provider. The byte validation below re-checks the same limit.
  if (file.size > MAX_IMAGE_BYTES) {
    return { ok: false, error: "Photos can be at most 8 MB. Try a smaller one." };
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const validation = validateImageUpload(bytes, file.type);
  if (!validation.ok) return { ok: false, error: validation.error };

  let uploadId: string | null = null;
  let client: ReturnType<typeof createAdminClient> = null;

  if (!promo) {
    client = createAdminClient();
    if (!client) {
      return {
        ok: false,
        error: "Photo uploads are unavailable right now. A photo is required to save; try again once uploads are connected.",
        demo: true,
      };
    }

    uploadId = `upl_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
    const { data: allowed, error: claimError } = await client.rpc("claim_image_upload", {
      p_id: uploadId,
      p_user_id: userId,
      p_business_id: businessId!.trim(),
      p_kind: kind,
      p_limit: SELLER_UPLOAD_DAILY_LIMIT,
    });

    if (claimError) {
      return {
        ok: false,
        error: "We could not verify your business for this upload. Try again.",
      };
    }
    if (allowed !== true) {
      return {
        ok: false,
        error: "You have reached today's photo upload limit or this business cannot accept photos.",
      };
    }
  }

  const discard = async () => {
    if (!client || !uploadId || !userId) return;
    await client
      .from("media_uploads")
      .update({ status: "discarded" })
      .eq("id", uploadId)
      .eq("user_id", userId);
  };

  try {
    const data = await uploadImage(bytes, validation.format, userId, kind);

    if (!promo && client && uploadId && userId) {
      const { error: storeError } = await client
        .from("media_uploads")
        .update({
          status: "stored",
          public_id: data.publicId,
          url: data.url,
          bytes: data.bytes,
          stored_at: new Date().toISOString(),
        })
        .eq("id", uploadId)
        .eq("user_id", userId);

      if (storeError) {
        await destroyImage(data.publicId);
        await discard();
        return { ok: false, error: "We could not save that photo. Try again." };
      }
    }

    return { ok: true, data };
  } catch (error) {
    await discard();
    return {
      ok: false,
      error: error instanceof Error ? error.message : "The photo could not be uploaded.",
    };
  }
}
