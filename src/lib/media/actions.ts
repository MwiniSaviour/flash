"use server";

import { requireAdmin } from "@/lib/admin/auth";
import { currentUserId } from "@/lib/auth/server";
import { hasCloudinaryEnv } from "@/lib/env";
import { uploadImage, type ImageUploadKind } from "@/lib/media/cloudinary";
import { MAX_IMAGE_BYTES, validateImageUpload } from "@/lib/media/validate";

import type { UploadedImage } from "./cloudinary";

/**
 * The one upload action.
 *
 * The browser hands over a File, never a credential. The server checks the
 * bytes, signs the upload to Cloudinary and returns the stored public URL.
 * Seller photo fields (cover, dish, poster) use the signed-in user's folder;
 * admin promo flyers use the admin's folder and require the admin gate.
 */

export type UploadResult =
  | { ok: true; data: UploadedImage }
  | { ok: false; error: string; demo?: boolean };

export async function uploadImageAction(
  formData: FormData,
  kind: ImageUploadKind,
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

  try {
    const data = await uploadImage(bytes, validation.format, userId, kind);
    return { ok: true, data };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : "The photo could not be uploaded.",
    };
  }
}
