import "server-only";

import { auth, clerkClient, currentUser } from "@clerk/nextjs/server";

import { getEnv } from "@/lib/env";
import { DEFAULT_ROLE, roleOf, type UserRole } from "@/lib/flash/roles";

/**
 * The server session.
 *
 * ScalDive runs signed-in as the seeded demo customer until Clerk is connected.
 * With Clerk mounted the real session wins, and a signed-out visitor gets
 * nobody at all — one customer's data never leaks into another's screen.
 */

/** The seeded demo customer. Matches the profile row in the demo seed. */
export const DEMO_USER_ID = "usr-saviour-mwini";

/** The signed-in customer's id, or null when nobody is signed in. */
export async function currentUserId(): Promise<string | null> {
  if (!getEnv().clerkPublishableKey) return DEMO_USER_ID;

  const { userId } = await auth();
  return userId ?? null;
}

/**
 * The signed-in account's ScalDive role.
 *
 * Clerk public metadata is the source of truth; the session token claim is a
 * faster fallback. Without Clerk, the demo account is a customer.
 */
export async function currentRole(): Promise<UserRole> {
  if (!getEnv().clerkPublishableKey) return DEFAULT_ROLE;

  const { sessionClaims } = await auth();
  const claim = (sessionClaims?.publicMetadata as { role?: unknown } | undefined)?.role;
  if (claim) return roleOf(claim);

  const user = await currentUser();
  return roleOf((user?.publicMetadata as { role?: unknown } | undefined)?.role);
}

/**
 * Mark an applicant as a business owner in Clerk.
 *
 * A session token can carry the old customer role until it refreshes, so the
 * console also accepts business ownership directly. This keeps the source of
 * truth aligned for the next token and for screens that only read the role.
 * Platform admins keep their admin role instead of being demoted.
 */
export async function grantBusinessOwnerRole(userId: string): Promise<void> {
  const env = getEnv();
  if (!env.clerkPublishableKey || !env.clerkSecretKey) return;

  const clerk = await clerkClient();
  const user = await clerk.users.getUser(userId);
  const metadata = { ...(user.publicMetadata ?? {}) } as Record<string, unknown>;
  if (
    metadata.role === "admin" ||
    metadata.role === "business_owner" ||
    metadata.role === "seller"
  ) {
    return;
  }

  await clerk.users.updateUserMetadata(userId, {
    publicMetadata: { ...metadata, role: "business_owner" },
  });
}

/** Clerk's own details for the signed-in customer, used to seed a profile row. */
export async function currentClerkIdentity(): Promise<{
  id: string;
  name: string;
  email: string;
  avatarUrl: string;
} | null> {
  if (!getEnv().clerkPublishableKey) return null;

  const user = await currentUser();
  if (!user) return null;

  const name =
    user.fullName ?? [user.firstName, user.lastName].filter(Boolean).join(" ");

  return {
    id: user.id,
    name: name || "ScalDive customer",
    email: user.primaryEmailAddress?.emailAddress ?? "",
    avatarUrl: user.imageUrl,
  };
}
