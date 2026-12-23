import "server-only";

import { currentRole, currentUserId } from "@/lib/auth/server";
import { getEnv } from "@/lib/env";

import { listBusinesses } from "./repository";
import { canManageBusiness } from "./roles";
import type { Business } from "./types";

/**
 * Whether the signed-in account may open any business console screen.
 *
 * The Clerk role is the normal gate, but an applicant owns a business the
 * moment their application is saved - before a refreshed session token carries
 * the new role. Ownership therefore also opens the console, and every query
 * stays scoped to currentUserId so nobody sees a business they do not own.
 */
export async function canOpenBusinessConsole(): Promise<boolean> {
  if (!getEnv().clerkPublishableKey) return true;

  const [role, userId] = await Promise.all([currentRole(), currentUserId()]);
  if (!userId) return false;
  if (canManageBusiness(role)) return true;

  try {
    return (await listBusinesses()).length > 0;
  } catch (error) {
    console.error("[console] business read failed; keeping access closed", error);
    return false;
  }
}

/**
 * Read the businesses that decide a console route's entry target.
 *
 * A failed read must not render a hub or products page as though the account
 * had no consoles; returning an empty list sends the visitor through the
 * zero-business target instead.
 */
export async function readConsoleBusinesses(): Promise<Business[]> {
  try {
    return await listBusinesses();
  } catch (error) {
    console.error("[console] business read failed; using the apply target", error);
    return [];
  }
}
