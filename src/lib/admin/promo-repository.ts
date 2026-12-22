import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";

import {
  sortPromoBanners,
  toPromoBanner,
  type PromoBanner,
} from "@/lib/flash/promo-banners";
import type { PromoBannerRow } from "@/lib/flash/rows";

/** Every banner, including inactive and out-of-window rows, for the admin editor. */
export async function listAllPromoBanners(): Promise<PromoBanner[]> {
  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data, error } = await client.from("promo_banners").select("*");
  if (error) throw error;

  return sortPromoBanners(((data ?? []) as PromoBannerRow[]).map(toPromoBanner));
}
