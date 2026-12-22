import "server-only";

import { auth } from "@clerk/nextjs/server";

import { requireAdmin } from "@/lib/admin/auth";
import { listAllPromoBanners } from "@/lib/admin/promo-repository";
import { signInHref } from "@/lib/auth/return-to";
import type { PromoBanner } from "@/lib/flash/promo-banners";
import { getEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

export type BannerAdminGate =
  | { kind: "not-found" }
  | { kind: "redirect"; href: string }
  | { kind: "unavailable" }
  | { kind: "ready"; banners: PromoBanner[] };

/** Server gate for /admin/banners: no Clerk is a 404, signed-out goes to sign-in,
 *  signed-in non-admins get a 404, and a missing or failing database fails closed. */
export async function openBannerAdmin(): Promise<BannerAdminGate> {
  if (!getEnv().clerkPublishableKey) return { kind: "not-found" };

  const { userId } = await auth();
  if (!userId) return { kind: "redirect", href: signInHref("/admin/banners") };

  const admin = await requireAdmin();
  if (!admin) return { kind: "not-found" };

  if (!createAdminClient()) return { kind: "unavailable" };

  try {
    return { kind: "ready", banners: await listAllPromoBanners() };
  } catch {
    console.error("[admin] banners could not be loaded");
    return { kind: "unavailable" };
  }
}
