import { getEnv } from "../env.ts";
import type { ImageAsset } from "../flash/types.ts";
import { isOwnedCloudinaryUrl, publicIdFromUrl } from "./url.ts";

/** The one neutral image shown when a seller has no owned upload to display. */
export const SELLER_IMAGE_PLACEHOLDER_SRC = "/assets/images/seller-placeholder.svg";

export const SELLER_IMAGE_REQUIRED_ERROR = "Upload a photo before saving.";

export type SellerImageContext = "restaurant" | "dish" | "event";

const PLACEHOLDER_ALT: Record<SellerImageContext, string> = {
  restaurant: "No kitchen photo uploaded yet",
  dish: "No dish photo uploaded yet",
  event: "No event poster uploaded yet",
};

const OWNED_ALT: Record<SellerImageContext, string> = {
  restaurant: "Kitchen photo",
  dish: "Dish photo",
  event: "Event poster",
};

const SELLER_UPLOAD_FOLDERS = ["cover", "dish", "poster"] as const;

export function placeholderAlt(context: SellerImageContext): string {
  return PLACEHOLDER_ALT[context];
}

export function sellerImageAlt(
  alt: string | null | undefined,
  context: SellerImageContext,
): string {
  return alt?.trim() || OWNED_ALT[context];
}

/** True when the URL is a Cloudinary asset inside this project's media folder. */
export function isProjectSellerUpload(src: string | null | undefined): boolean {
  if (!src) return false;
  const publicId = publicIdFromUrl(src.trim());
  if (!publicId) return false;
  const { cloudinaryFolder } = getEnv();
  return Boolean(cloudinaryFolder) && publicId.startsWith(`${cloudinaryFolder}/`);
}

/**
 * True when the URL is an upload the signed-in seller made for a seller image
 * field. Admin promo flyers and foreign folders are never seller images.
 */
export function isOwnedSellerImage(
  src: string | null | undefined,
  userId: string,
): boolean {
  const value = src?.trim();
  if (!value || !userId || !isOwnedCloudinaryUrl(value, userId)) return false;
  const publicId = publicIdFromUrl(value);
  if (!publicId) return false;
  const { cloudinaryFolder } = getEnv();
  const prefix = `${cloudinaryFolder}/${userId}/`;
  if (!publicId.startsWith(prefix)) return false;
  const kind = publicId.slice(prefix.length).split("/")[0];
  return SELLER_UPLOAD_FOLDERS.includes(kind as (typeof SELLER_UPLOAD_FOLDERS)[number]);
}

/**
 * The Cloudinary public id an account owns, or null when the stored image is a
 * shared catalogue asset or belongs to someone else. Only owned assets may be
 * cleaned up after a seller replaces an image.
 */
export function ownedSellerPublicId(
  src: string | null | undefined,
  userId: string,
): string | null {
  if (!isOwnedSellerImage(src, userId)) return null;
  return publicIdFromUrl(src!.trim());
}

export function requireOwnedSellerImage(
  src: string | null | undefined,
  userId: string,
): { ok: true; src: string } | { ok: false; error: string } {
  const value = src?.trim() ?? "";
  if (!isOwnedSellerImage(value, userId)) {
    return { ok: false, error: SELLER_IMAGE_REQUIRED_ERROR };
  }
  return { ok: true, src: value };
}

/** Normalizes a stored seller image for display without touching stored rows. */
export function sellerDisplayImage(
  src: string | null | undefined,
  alt: string | null | undefined,
  context: SellerImageContext,
): ImageAsset {
  if (!isProjectSellerUpload(src)) {
    return { src: SELLER_IMAGE_PLACEHOLDER_SRC, alt: placeholderAlt(context) };
  }
  return { src: src!.trim(), alt: sellerImageAlt(alt, context) };
}

/** The editable field value: blank unless the signed-in seller owns the upload. */
export function sellerFormImage(
  src: string | null | undefined,
  userId: string,
): string {
  return isOwnedSellerImage(src, userId) ? src!.trim() : "";
}
