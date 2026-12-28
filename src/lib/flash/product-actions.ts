"use server";

import { revalidatePath } from "next/cache";

import { currentRole, currentUserId } from "@/lib/auth/server";
import {
  isOwnedSellerImage,
  requireOwnedSellerImage,
  sellerImageAlt,
  SELLER_IMAGE_REQUIRED_ERROR,
} from "@/lib/media/seller-images";
import { createAdminClient } from "@/lib/supabase/admin";

import { getApprovedBusiness } from "./repository";

/**
 * Seller-owned product writes.
 *
 * A seller creates, edits and archives only rows whose `owner_user_id` is
 * their Clerk id. Admins may manage any row. Image fields accept only owned
 * console uploads; an existing owned image may be retained while editing.
 */

export type ProductKind = "restaurant";
export type ProductValues = Record<string, string | number>;
export type SaveProductResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

function restaurantPatch(values: ProductValues) {
  return {
    name: String(values.name ?? ""),
    tagline: String(values.tagline ?? ""),
    cuisine: String(values.cuisine ?? ""),
    neighbourhood: String(values.neighbourhood ?? ""),
    city: String(values.city ?? "").trim(),
    delivery_fee: Number(values.delivery_fee ?? 0),
    eta_minutes: Number(values.eta_minutes ?? 0),
    distance_km: Number(values.distance_km ?? 0),
    image_src: String(values.image_src ?? ""),
    image_alt: String(values.image_alt ?? ""),
    updated_at: new Date().toISOString(),
  };
}

export async function saveProduct(
  kind: ProductKind,
  values: ProductValues,
): Promise<SaveProductResult> {
  if (String(kind) !== "restaurant") {
    return { ok: false, error: "Events are managed from the events console." };
  }

  const client = createAdminClient();
  if (!client) return { ok: false, error: "Database is not configured." };

  const userId = await currentUserId();
  if (!userId) return { ok: false, error: "Sign in to manage products." };

  const city = String(values.city ?? "").trim();
  if (!city) return { ok: false, error: "Tell customers which city this is in." };

  const role = await currentRole();
  const table = "restaurants";
  const id = values.id ? String(values.id) : "";
  const context = "restaurant" as const;
  const chosen = String(values.image_src ?? "").trim();
  let image: { src: string; alt: string };

  if (id) {
    const { data: existing, error: readError } = await client
      .from(table)
      .select("owner_user_id, image_src, image_alt, business_id")
      .eq("id", id)
      .maybeSingle();
    if (readError) return { ok: false, error: "That product could not be loaded." };
    if (!existing) return { ok: false, error: "That product no longer exists." };

    if (role !== "admin" && existing.owner_user_id !== userId) {
      return { ok: false, error: "Not your product." };
    }

    if (existing.business_id) {
      const { data: business, error: businessError } = await client
        .from("businesses")
        .select("archived_at")
        .eq("id", existing.business_id)
        .maybeSingle();
      if (businessError) return { ok: false, error: "That product could not be loaded." };
      if (business?.archived_at) {
        return { ok: false, error: "That business has been deleted." };
      }
    }

    if (chosen) {
      const checked = requireOwnedSellerImage(chosen, userId);
      if (!checked.ok) return checked;
      image = { src: checked.src, alt: sellerImageAlt(String(values.image_alt ?? ""), context) };
    } else {
      const owner = typeof existing.owner_user_id === "string" ? existing.owner_user_id : "";
      const existingSrc = typeof existing.image_src === "string" ? existing.image_src : "";
      const mayRetain =
        role === "admin" || owner === userId
          ? isOwnedSellerImage(existingSrc, owner)
          : false;
      if (!mayRetain) return { ok: false, error: SELLER_IMAGE_REQUIRED_ERROR };
      image = {
        src: existingSrc,
        alt: sellerImageAlt(String(values.image_alt ?? ""), context),
      };
    }

    const next = { ...values, image_src: image.src, image_alt: image.alt };
    const patch = restaurantPatch(next);
    const { error } = await client.from(table).update(patch).eq("id", id);
    if (error) return { ok: false, error: error.message };
  } else {
    const business = await getApprovedBusiness("restaurant");
    if (!business) {
      return {
        ok: false,
        error: "Your application is not approved yet, so you cannot publish yet.",
      };
    }

    const checked = requireOwnedSellerImage(chosen, userId);
    if (!checked.ok) return checked;
    const next = {
      ...values,
      city,
      image_src: checked.src,
      image_alt: sellerImageAlt(String(values.image_alt ?? ""), context),
    };

    const base = {
      ...restaurantPatch(next),
      id: `rst-${crypto.randomUUID().slice(0, 8)}`,
      slug: String(values.slug ?? values.name ?? "kitchen")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, ""),
      rating: 0,
      rating_count: 0,
      discount_percent: 0,
      created_at: new Date().toISOString(),
      owner_user_id: userId,
      business_id: business.id,
    };
    const { data, error } = await client.from("restaurants").insert(base).select("id").single();
    if (error) return { ok: false, error: error.message };
    revalidatePath("/");
    revalidatePath("/food");
    revalidatePath("/search");
    revalidatePath("/sitemap.xml");
    revalidatePath("/dashboard/products");
    return { ok: true, id: data.id };
  }

  revalidatePath("/");
  revalidatePath("/food");
  revalidatePath("/search");
  revalidatePath("/sitemap.xml");
  revalidatePath("/dashboard/products");
  return { ok: true, id };
}
