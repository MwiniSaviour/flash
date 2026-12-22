import "server-only";

import { currentRole, currentUserId } from "@/lib/auth/server";
import { getEnv } from "@/lib/env";

import { listBusinesses } from "./repository";
import { canManageBusiness } from "./roles";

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

  return (await listBusinesses()).length > 0;
}
