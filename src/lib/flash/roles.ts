/** Flash account roles, stored in Clerk public metadata as `role`. */
export const USER_ROLES = ["admin", "business_owner", "seller", "customer"] as const;

export type UserRole = (typeof USER_ROLES)[number];

/** Human labels, also the names to use when assigning roles in Clerk Dashboard. */
export const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Administrator",
  business_owner: "Business owner",
  seller: "Seller",
  customer: "Customer",
};

export const DEFAULT_ROLE: UserRole = "customer";

/** Read a role from Clerk metadata, defaulting everyone else to customer. */
export function roleOf(value: unknown): UserRole {
  return value === "admin" || value === "business_owner" || value === "seller"
    ? value
    : DEFAULT_ROLE;
}

/** Both Clerk owner-role names grant the same console and ownership rights. */
export function isBusinessRole(role: UserRole): boolean {
  return role === "business_owner" || role === "seller";
}

/** Who may open the business console. Platform admins may inspect it too. */
export function canManageBusiness(role: UserRole): boolean {
  return isBusinessRole(role) || role === "admin";
}
