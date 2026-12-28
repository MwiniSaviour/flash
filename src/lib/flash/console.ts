import type { IconName } from "@/components/flash/Icon";

import type { Business } from "./types";

/**
 * The two consoles a business can own.
 *
 * A driver has no console — that surface is out of scope. Keeping this union
 * here lets the shell, the drawer and the switcher agree on what a console is.
 */
export type ConsoleKind = "restaurant" | "events";

export type ConsoleSection = {
  /** The path under the business console. Empty is the overview. */
  path: string;
  label: string;
  /** A shorter label for the phone tab bar. */
  shortLabel?: string;
  icon: IconName;
};

/** Each section is a real route, so the browser's back button and URLs work. */
export const CONSOLE_SECTIONS: Record<ConsoleKind, ConsoleSection[]> = {
  restaurant: [
    { path: "", label: "Overview", icon: "home" },
    { path: "orders", label: "Orders", icon: "receipt" },
    { path: "dishes", label: "Dishes", icon: "bowl" },
    { path: "customers", label: "Customers", icon: "user" },
    { path: "storefront", label: "Storefront", icon: "store" },
    { path: "settlement", label: "Payments", icon: "banknote" },
  ],
  events: [
    { path: "", label: "Overview", icon: "home" },
    { path: "tickets", label: "Tickets", icon: "ticket" },
    { path: "events", label: "Events", icon: "calendar" },
    { path: "ticket-types", label: "Ticket types", shortLabel: "Tiers", icon: "ticket-stub" },
    { path: "attendees", label: "Attendees", icon: "user" },
    { path: "requests", label: "Requests", icon: "bell" },
    { path: "settlement", label: "Payments", icon: "banknote" },
  ],
};

/** The handful of sections that get a bottom tab on the phone. */
export const CONSOLE_PRIMARY_PATHS: Record<ConsoleKind, string[]> = {
  restaurant: ["", "orders", "dishes", "storefront", "settlement"],
  events: ["", "tickets", "events", "ticket-types", "settlement"],
};

export const CONSOLE_LABEL: Record<ConsoleKind, string> = {
  restaurant: "Kitchen console",
  events: "Events console",
};

const CONSOLE_KINDS: ConsoleKind[] = ["restaurant", "events"];
export const CONSOLE_APPLY_HREF = "/business/apply";
export const CONSOLE_HUB_HREF = "/dashboard";
export const CONSOLE_BUSINESSES_HREF = "/dashboard/businesses";
export const CONSOLE_PRODUCTS_HREF = "/dashboard/products";

/** A business that has a console at all. Drivers do not. */
export function isConsoleBusiness(
  business: Business,
): business is Business & { kind: ConsoleKind } {
  return business.kind === "restaurant" || business.kind === "events";
}

/** Every kitchen or events business; drivers are never console businesses. */
export function consoleBusinesses(
  businesses: Business[],
): Array<Business & { kind: ConsoleKind }> {
  return businesses.filter(isConsoleBusiness);
}

/** The URL of one console section. */
export function consoleHref(kind: ConsoleKind, businessId: string, section = ""): string {
  const base = `/dashboard/${kind}/${businessId}`;
  return section ? `${base}/${section}` : base;
}

/**
 * Where an account belongs after signing in or opening the dashboard.
 *
 * Zero console businesses apply, one opens its console directly, and two or
 * more keep the hub with its switcher. Pending and declined businesses still
 * count; drivers do not.
 */
export function consoleEntryHref(businesses: Business[]): string {
  const consoles = consoleBusinesses(businesses);
  if (consoles.length === 0) return CONSOLE_APPLY_HREF;
  if (consoles.length === 1) return consoleHref(consoles[0].kind, consoles[0].id);
  return CONSOLE_HUB_HREF;
}

/** Where the products page sends an account under the same count policy. */
export function productsEntryHref(businesses: Business[]): string {
  const consoles = consoleBusinesses(businesses);
  if (consoles.length === 0) return CONSOLE_APPLY_HREF;
  if (consoles.length === 1) return consoleHref(consoles[0].kind, consoles[0].id);
  return CONSOLE_PRODUCTS_HREF;
}

/** The distinct product kinds an account owns, in canonical console order. */
export function ownedConsoleKinds(businesses: Business[]): ConsoleKind[] {
  const consoles = consoleBusinesses(businesses);
  return CONSOLE_KINDS.filter((kind) => consoles.some((business) => business.kind === kind));
}

/** The notifications page's way back once an account has at least one console. */
export function consoleBackTarget(
  businesses: Business[],
): { href: string; label: string } {
  const consoles = consoleBusinesses(businesses);
  if (consoles.length === 1) {
    return {
      href: consoleHref(consoles[0].kind, consoles[0].id),
      label: "Back to your console",
    };
  }
  if (consoles.length > 1) {
    return { href: CONSOLE_HUB_HREF, label: "Back to business hub" };
  }
  return { href: CONSOLE_APPLY_HREF, label: "Apply to run a business" };
}
