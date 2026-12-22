import "server-only";

import { auth } from "@clerk/nextjs/server";

import { requireAdmin } from "@/lib/admin/auth";
import { signInHref } from "@/lib/auth/return-to";
import { listApplications, type AdminApplication } from "@/lib/flash/admin-repository";
import { getEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

export type ApprovalsAdminGate =
  | { kind: "not-found" }
  | { kind: "redirect"; href: string }
  | { kind: "unavailable" }
  | { kind: "ready"; applications: AdminApplication[] };

/** Server gate for /admin/approvals: no Clerk is a 404, signed-out goes to
 *  sign-in, signed-in non-admins get a 404, and a missing or failing database
 *  fails closed. */
export async function openApprovalsAdmin(): Promise<ApprovalsAdminGate> {
  if (!getEnv().clerkPublishableKey) return { kind: "not-found" };

  const { userId } = await auth();
  if (!userId) return { kind: "redirect", href: signInHref("/admin/approvals") };

  const admin = await requireAdmin();
  if (!admin) return { kind: "not-found" };

  if (!createAdminClient()) return { kind: "unavailable" };

  try {
    return { kind: "ready", applications: await listApplications() };
  } catch {
    console.error("[admin] applications could not be loaded");
    return { kind: "unavailable" };
  }
}
