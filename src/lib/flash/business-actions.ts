"use server";

import { revalidatePath } from "next/cache";

import { currentClerkIdentity, currentUserId, grantBusinessOwnerRole } from "@/lib/auth/server";
import { commitImageWrite, destroyImage } from "@/lib/media/cloudinary";
import {
  isOwnedSellerImage,
  ownedSellerPublicId,
  requireOwnedSellerImage,
  sellerImageAlt,
  SELLER_IMAGE_REQUIRED_ERROR,
  type SellerImageContext,
} from "@/lib/media/seller-images";
import { publicIdFromUrl } from "@/lib/media/url";
import {
  createTransferRecipient,
  listPaystackBanks,
  newReference,
  paystackConfigured,
  requestTransfer,
} from "@/lib/payments/paystack";
import { notifyCompletion, notifyOrderUpdate } from "@/lib/notifications/service";
import { startCommissionCheckout } from "@/lib/payments/service";
import { createAdminClient } from "@/lib/supabase/admin";

import type { ConsoleKind } from "./console";
import { FREE_TICKET_TYPE, isEventCategory, isEventTicketType } from "./event-options";
import { NEW_KITCHEN_ETA_MINUTES } from "./kitchen-display";
import { assertSellerOwns } from "./ownership";
import { ensureProfile } from "./profile";
import { getApprovedBusiness, getOwnedBusiness } from "./repository";
import { upsertSeller } from "./sellers";
import { settlementSummaryFromRow } from "./settlement";
import type { Business, BusinessKind, BusinessStatus, SettlementSummary } from "./types";

/**
 * The business actions.
 *
 * Everything a kitchen owner or an event promoter does: apply, post what they
 * sell, set the price, put an offer on, and deal with the orders that come in.
 *
 * Two rules hold everywhere here:
 *
 *   1. Nothing is published until the platform has approved the application.
 *   2. Nothing is published unless the signed-in account owns it.
 *
 * The price is always the database's — a browser that asks for a different one
 * is ignored.
 */

export type BusinessResult<T> = { ok: true; data: T } | { ok: false; error: string };

export type BusinessInput = {
  kind: BusinessKind;
  name: string;
  phone: string;
  neighbourhood: string;
  city: string;
  about: string;
  acceptedTerms: boolean;
  declaration: boolean;
};

const KIND_LABEL: Record<BusinessKind, string> = {
  restaurant: "a kitchen",
  events: "an events company",
  driver: "a driver",
};

function slugify(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/* -------------------------------------------------------------------------- */
/* Applying                                                                    */
/* -------------------------------------------------------------------------- */

/** Apply to run a kitchen or promote events. Drivers apply through ScalMart. */
export async function applyForBusiness(
  input: BusinessInput,
): Promise<BusinessResult<{ id: string; status: BusinessStatus }>> {
  if (input.kind === "driver") {
    return {
      ok: false,
      error: "Driver applications use the unified driver application form on ScalMart.",
    };
  }

  const name = input.name.trim();
  if (!name) return { ok: false, error: "Tell us the name of the business." };
  const city = input.city.trim();
  if (!city) return { ok: false, error: "Tell customers which city this is in." };
  if (!input.acceptedTerms) {
    return { ok: false, error: "Agree to the Terms of Service and Privacy Policy to continue." };
  }
  if (!input.declaration) {
    return { ok: false, error: "Confirm the declaration of intent to continue." };
  }

  const userId = await currentUserId();
  if (!userId) return { ok: false, error: "Sign in to apply." };

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  // The signed-in account already owns the email; never trust a browser field.
  const identity = await currentClerkIdentity();
  const profile = await ensureProfile(client, userId);
  const email = (profile.email || identity?.email || "").trim();
  if (!email) {
    return { ok: false, error: "Your account does not have an email address." };
  }

  // One live application per kind: applying again while one is waiting only
  // slows the answer down.
  const { data: existing, error: existingError } = await client
    .from("businesses")
    .select("id, status")
    .eq("user_id", userId)
    .eq("kind", input.kind)
    .in("status", ["pending", "approved"])
    .is("archived_at", null)
    .maybeSingle();

  if (existingError) throw existingError;
  if (existing) {
    return {
      ok: false,
      error:
        existing.status === "approved"
          ? `You already run ${KIND_LABEL[input.kind]}.`
          : "You already have an application under review.",
    };
  }

  try {
    await upsertSeller({
      clerkUserId: userId,
      displayName: profile.name.trim() || identity?.name?.trim() || "ScalDive seller",
      email,
    });
  } catch {
    return { ok: false, error: "We could not send your application. Try again." };
  }

  const id = `biz_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;

  const { error } = await client.from("businesses").insert({
    id,
    user_id: userId,
    kind: input.kind,
    name,
    email,
    phone: input.phone.trim(),
    neighbourhood: input.neighbourhood.trim(),
    city,
    about: input.about.trim(),
    status: "pending",
  });

  if (error) return { ok: false, error: "We could not send your application. Try again." };

  if (input.kind === "restaurant") {
    const { error: venueError } = await client.from("restaurants").insert({
      id: `rst_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`,
      slug: `${slugify(name) || "kitchen"}-${Date.now().toString().slice(-5)}`,
      name,
      tagline: "",
      cuisine: "Ghanaian",
      neighbourhood: input.neighbourhood.trim(),
      city,
      rating: 0,
      rating_count: 0,
      delivery_fee: 0,
      eta_minutes: NEW_KITCHEN_ETA_MINUTES,
      distance_km: 0,
      owner_user_id: userId,
      seller_user_id: userId,
      business_id: id,
      image_src: "",
      image_alt: "",
    });

    if (venueError) {
      await client.from("businesses").delete().eq("id", id);
      return { ok: false, error: "We could not finish setting up your kitchen. Try again." };
    }
  }

  // The console gate reads the Clerk role. The applicant already owns the
  // business, so a Clerk hiccup must not turn their new console into a 404:
  // ownership opens it until the role catches up.
  try {
    await grantBusinessOwnerRole(userId);
  } catch (roleError) {
    console.error("[business] could not grant business_owner role", {
      userId,
      message: roleError instanceof Error ? roleError.message : "unknown error",
    });
  }

  if ((profile as { role?: string }).role !== "admin") {
    const { error: profileRoleError } = await client
      .from("profiles")
      .update({ role: "business" })
      .eq("id", userId);
    if (profileRoleError) {
      console.error("[business] could not mirror business role on profile", {
        userId,
        message: profileRoleError.message,
      });
    }
  }

  revalidatePath("/profile");
  revalidateConsole(input.kind, id);

  return { ok: true, data: { id, status: "pending" } };
}

/* -------------------------------------------------------------------------- */
/* The gate                                                                    */
/* -------------------------------------------------------------------------- */

/**
 * The approval gate.
 *
 * A business may only publish once the platform has approved its application.
 */
async function requireApproved(
  kind: BusinessKind,
  businessId?: string,
): Promise<{ userId: string; business: Business } | { error: string }> {
  const userId = await currentUserId();
  if (!userId) return { error: "Sign in to manage your business." };

  const business =
    businessId && (kind === "restaurant" || kind === "events")
      ? await getOwnedBusiness(businessId, kind)
      : await getApprovedBusiness(kind);

  if (!business) {
    return { error: "That business is not yours to manage." };
  }
  if (business.status !== "approved") {
    return {
      error: "Your application is not approved yet, so you cannot publish yet.",
    };
  }

  return { userId, business };
}

function resolveEditedSellerImage(
  input: { imageSrc?: string; imageAlt?: string },
  existing: { image_src?: unknown; image_alt?: unknown },
  userId: string,
  context: SellerImageContext,
): { ok: true; src: string; alt: string; isNew: boolean } | { ok: false; error: string } {
  const previousSrc = typeof existing.image_src === "string" ? existing.image_src.trim() : "";
  const previousAlt = typeof existing.image_alt === "string" ? existing.image_alt : undefined;
  const chosen = input.imageSrc?.trim() ?? "";

  if (chosen) {
    const image = requireOwnedSellerImage(chosen, userId);
    if (!image.ok) return image;
    return {
      ok: true,
      src: image.src,
      alt: sellerImageAlt(input.imageAlt, context),
      isNew: image.src !== previousSrc,
    };
  }

  if (isOwnedSellerImage(previousSrc, userId)) {
    return {
      ok: true,
      src: previousSrc,
      alt: input.imageAlt?.trim() || sellerImageAlt(previousAlt, context),
      isNew: false,
    };
  }

  return { ok: false, error: SELLER_IMAGE_REQUIRED_ERROR };
}

/* -------------------------------------------------------------------------- */
/* Kitchens                                                                    */
/* -------------------------------------------------------------------------- */

/** Post a dish on the kitchen's menu. */
export async function publishMenuItem(input: {
  restaurantId: string;
  businessId: string;
  name: string;
  description: string;
  price: number;
  imageSrc?: string;
  imageAlt?: string;
}): Promise<BusinessResult<{ id: string }>> {
  const name = input.name.trim();
  if (!name) return { ok: false, error: "Give the dish a name." };
  if (!Number.isFinite(input.price) || input.price < 0) {
    return { ok: false, error: "Set a price for the dish." };
  }

  const gate = await requireApproved("restaurant", input.businessId);
  if ("error" in gate) return { ok: false, error: gate.error };

  const image = requireOwnedSellerImage(input.imageSrc, gate.userId);
  if (!image.ok) return { ok: false, error: image.error };

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data: kitchen, error: kitchenError } = await client
    .from("restaurants")
    .select("id, slug, seller_user_id, owner_user_id, business_id")
    .eq("id", input.restaurantId)
    .maybeSingle();

  if (kitchenError) throw kitchenError;
  if (!kitchen) return { ok: false, error: "That kitchen is no longer here." };
  try {
    assertSellerOwns(
      (kitchen as { seller_user_id?: string | null }).seller_user_id ?? kitchen.owner_user_id,
      gate.userId,
      "business_owner",
    );
  } catch {
    return { ok: false, error: "That kitchen is not yours to change." };
  }
  if (kitchen.business_id !== gate.business.id) {
    return { ok: false, error: "That kitchen is not yours to change." };
  }

  const id = `mi_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
  const price = Math.round(input.price);

  const { error } = await client.from("menu_items").insert({
    id,
    restaurant_id: input.restaurantId,
    seller_user_id: gate.userId,
    name,
    description: input.description.trim(),
    tagline: "Made for you tonight",
    price,
    image_src: image.src,
    image_alt: sellerImageAlt(input.imageAlt, "dish"),
    popular: false,
    vegetarian: false,
  });

  if (error) {
    const uploaded = input.imageSrc ? publicIdFromUrl(input.imageSrc) : null;
    if (uploaded) await destroyImage(uploaded);
    return { ok: false, error: "We could not add that dish. Try again." };
  }

  // The dish comes with the two portions and the extras the kitchen offers.
  const { error: sizeError } = await client.from("menu_item_sizes").insert([
    { id: `${id}-regular`, menu_item_id: id, name: "Regular", price, position: 1 },
    { id: `${id}-large`, menu_item_id: id, name: "Large", price: Math.round(price * 1.3), position: 2 },
  ]);

  if (sizeError) return { ok: false, error: "We could not set that dish's portions." };

  revalidateConsole("restaurant", gate.business.id);
  revalidatePath(`/food/${kitchen.slug}`);

  return { ok: true, data: { id } };
}

/** Change the price of a dish. */
export async function setMenuItemPrice(input: {
  menuItemId: string;
  price: number;
}): Promise<BusinessResult<{ price: number }>> {
  if (!Number.isFinite(input.price) || input.price < 0) {
    return { ok: false, error: "Set a price for the dish." };
  }

  const gate = await requireApproved("restaurant");
  if ("error" in gate) return { ok: false, error: gate.error };

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data: item, error: itemError } = await client
    .from("menu_items")
    .select("id, restaurant_id, restaurants!inner(seller_user_id, owner_user_id)")
    .eq("id", input.menuItemId)
    .maybeSingle();

  if (itemError) throw itemError;
  if (!item) return { ok: false, error: "That dish is no longer on the menu." };

  const owner = item.restaurants as unknown as
    | { seller_user_id?: string | null; owner_user_id: string }
    | null;
  try {
    assertSellerOwns(owner?.seller_user_id ?? owner?.owner_user_id, gate.userId, "business_owner");
  } catch {
    return { ok: false, error: "That dish is not yours to change." };
  }

  const price = Math.round(input.price);

  const { error } = await client
    .from("menu_items")
    .update({ price })
    .eq("id", input.menuItemId);

  if (error) return { ok: false, error: "We could not change that price." };

  const { error: sizeError } = await client
    .from("menu_item_sizes")
    .update({ price })
    .eq("id", `${input.menuItemId}-regular`);

  if (sizeError) return { ok: false, error: "We could not change that price." };

  revalidateConsole("restaurant");

  return { ok: true, data: { price } };
}

/** Put the kitchen's weekly offer on, or take it off. */
export async function setRestaurantDiscount(input: {
  restaurantId: string;
  percent: number;
}): Promise<BusinessResult<{ percent: number }>> {
  const percent = Math.round(input.percent);
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
    return { ok: false, error: "An offer runs between 0 and 100 percent." };
  }

  const gate = await requireApproved("restaurant");
  if ("error" in gate) return { ok: false, error: gate.error };

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data: kitchen, error: kitchenError } = await client
    .from("restaurants")
    .select("id, seller_user_id, owner_user_id")
    .eq("id", input.restaurantId)
    .maybeSingle();

  if (kitchenError) throw kitchenError;
  if (!kitchen) return { ok: false, error: "That kitchen is no longer here." };
  try {
    assertSellerOwns(
      (kitchen as { seller_user_id?: string | null }).seller_user_id ?? kitchen.owner_user_id,
      gate.userId,
      "business_owner",
    );
  } catch {
    return { ok: false, error: "That kitchen is not yours to change." };
  }

  const { error } = await client
    .from("restaurants")
    .update({ discount_percent: percent })
    .eq("id", input.restaurantId);

  if (error) return { ok: false, error: "We could not set that offer." };

  revalidateConsole("restaurant");
  revalidatePath("/food");

  return { ok: true, data: { percent } };
}

/* -------------------------------------------------------------------------- */
/* Events                                                                      */
/* -------------------------------------------------------------------------- */

function isClockTime(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function normalizeEventSchedule(input: {
  date: string;
  endDate?: string;
  startTime: string;
  endTime: string;
}):
  | { ok: true; date: string; endDate: string; startTime: string; endTime: string }
  | { ok: false; error: string } {
  const date = input.date.trim();
  if (!isCalendarDate(date)) {
    return { ok: false, error: "Pick a start date and time." };
  }

  const endDate = (input.endDate ?? date).trim();
  if (!isCalendarDate(endDate)) {
    return { ok: false, error: "Pick an end date and time." };
  }

  const startTime = input.startTime.trim();
  if (!isClockTime(startTime)) {
    return { ok: false, error: "Pick a start date and time." };
  }

  const endTime = input.endTime.trim();
  if (!isClockTime(endTime)) {
    return { ok: false, error: "Pick an end date and time." };
  }

  if (endDate < date) {
    return { ok: false, error: "The end date cannot be before the start date." };
  }
  if (endDate === date && endTime <= startTime) {
    return { ok: false, error: "The end time must be after the start time." };
  }

  return { ok: true, date, endDate, startTime, endTime };
}

function normalizeEventCategories(
  value: string[] | undefined,
): { ok: true; categories: string[] } | { ok: false; error: string } {
  const categories = [
    ...new Set((value ?? []).map((category) => category.trim()).filter(Boolean)),
  ];
  if (categories.length === 0) {
    return { ok: false, error: "Choose at least one category." };
  }
  if (!categories.every(isEventCategory)) {
    return { ok: false, error: "Choose a valid category." };
  }
  return { ok: true, categories };
}

export type EventTierInput = {
  type?: string;
  name?: string;
  price: number;
  available: number | null;
  unlimited?: boolean;
};

type NormalizedEventTier = {
  name: string;
  price: number;
  available: number;
  unlimited: boolean;
};

function normalizeEventTiers(
  tiers: EventTierInput[] | undefined,
): { ok: true; tiers: NormalizedEventTier[] } | { ok: false; error: string } {
  if (!tiers || tiers.length === 0) {
    return { ok: false, error: "Add at least one ticket type." };
  }

  const seen = new Set<string>();
  const normalized: NormalizedEventTier[] = [];

  for (const tier of tiers) {
    const name = (tier.type ?? tier.name ?? "").trim();
    if (!isEventTicketType(name)) {
      return { ok: false, error: "Choose a valid ticket type." };
    }
    if (seen.has(name)) {
      return { ok: false, error: "Each ticket type can only be added once." };
    }
    seen.add(name);

    const price = name === FREE_TICKET_TYPE ? 0 : tier.price;
    if (!Number.isFinite(price) || price < 0) {
      return { ok: false, error: "Set a price for each paid ticket type." };
    }

    const unlimited = tier.unlimited === true || tier.available === null;
    if (
      !unlimited &&
      (!Number.isFinite(tier.available) || (tier.available as number) < 0)
    ) {
      return { ok: false, error: "Set how many tickets are available for each type." };
    }

    normalized.push({
      name,
      price: Math.round(price),
      available: unlimited ? 0 : Math.round(tier.available as number),
      unlimited,
    });
  }

  return { ok: true, tiers: normalized };
}

/**
 * Keep the event's public summary in step with its ticket types.
 *
 * `price_from` and `capacity` are denormalised onto the event for cards and
 * lists, so every tier mutation has to recompute them from the rows that are
 * actually on sale. Returns false when the tiers cannot be read or the event
 * cannot be updated; callers surface a failure instead of leaving a stale
 * "from" price on the storefront.
 */
async function refreshEventTotals(
  client: NonNullable<ReturnType<typeof createAdminClient>>,
  eventId: string,
): Promise<boolean> {
  const { data, error } = await client
    .from("event_tiers")
    .select("price, available, unlimited")
    .eq("event_id", eventId);
  if (error) return false;

  const tiers = (data ?? []) as {
    price?: number | null;
    available?: number | null;
    unlimited?: boolean | null;
  }[];
  if (tiers.length === 0) return false;

  const priceFrom = Math.min(
    ...tiers.map((tier) => Math.max(0, Math.round(Number(tier.price) || 0))),
  );
  const capacity = tiers.reduce(
    (sum, tier) =>
      tier.unlimited
        ? sum
        : sum + Math.max(0, Math.round(Number(tier.available) || 0)),
    0,
  );

  const { error: updateError } = await client
    .from("events")
    .update({ price_from: priceFrom, capacity })
    .eq("id", eventId);
  return !updateError;
}

/** Post an event with one or more ticket tiers. */
export async function publishEvent(input: {
  businessId: string;
  title: string;
  subtitle?: string;
  venue: string;
  neighbourhood?: string;
  city: string;
  date: string;
  endDate?: string;
  startTime: string;
  endTime: string;
  categories: string[];
  tiers: EventTierInput[];
  imageSrc?: string;
  imageAlt?: string;
}): Promise<BusinessResult<{ id: string; slug: string }>> {
  const title = input.title.trim();
  if (!title) return { ok: false, error: "Give the event a name." };
  if (!input.venue.trim()) return { ok: false, error: "Where is it happening?" };
  const city = input.city.trim();
  if (!city) return { ok: false, error: "Tell customers which city this is in." };

  const schedule = normalizeEventSchedule(input);
  if (!schedule.ok) return { ok: false, error: schedule.error };

  const categoryResult = normalizeEventCategories(input.categories);
  if (!categoryResult.ok) return { ok: false, error: categoryResult.error };

  const tierResult = normalizeEventTiers(input.tiers);
  if (!tierResult.ok) return { ok: false, error: tierResult.error };

  const subtitle = (input.subtitle ?? "").trim();
  const priceFrom = Math.min(...tierResult.tiers.map((tier) => tier.price));
  const capacity = tierResult.tiers.reduce(
    (sum, tier) => sum + (tier.unlimited ? 0 : tier.available),
    0,
  );

  const gate = await requireApproved("events", input.businessId);
  if ("error" in gate) return { ok: false, error: gate.error };

  const image = requireOwnedSellerImage(input.imageSrc, gate.userId);
  if (!image.ok) return { ok: false, error: image.error };

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const slug = `${slugify(title)}-${Date.now().toString().slice(-5)}`;

  const eventId = `evt_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;

  const { error } = await client.from("events").insert({
    id: eventId,
    slug,
    title,
    subtitle,
    description: subtitle,
    venue: input.venue.trim(),
    neighbourhood: (input.neighbourhood ?? "").trim(),
    city,
    distance_km: 0,
    seller_user_id: gate.userId,
    event_date: schedule.date,
    end_date: schedule.endDate,
    start_time: schedule.startTime,
    end_time: schedule.endTime,
    image_src: image.src,
    image_alt: sellerImageAlt(input.imageAlt, "event"),
    categories: categoryResult.categories,
    featured: false,
    trending: false,
    live: false,
    price_from: priceFrom,
    going: 0,
    capacity,
    owner_user_id: gate.userId,
    business_id: gate.business.id,
    discount_percent: 0,
  });

  if (error) {
    const uploaded = input.imageSrc ? publicIdFromUrl(image.src) : null;
    if (uploaded) await destroyImage(uploaded);
    return { ok: false, error: "We could not publish that event. Try again." };
  }

  const tierRows = tierResult.tiers.map((tier) => ({
    id: `tier_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`,
    event_id: eventId,
    seller_user_id: gate.userId,
    name: tier.name,
    description: "",
    price: tier.price,
    perks: [],
    available: tier.available,
    unlimited: tier.unlimited,
  }));

  const { error: tierError } = await client.from("event_tiers").insert(tierRows);

  if (tierError) {
    const { error: cleanupError } = await client
      .from("events")
      .delete()
      .eq("id", eventId);
    if (cleanupError) {
      console.error("[business] could not roll back event after tier failure", {
        eventId,
        message: cleanupError.message,
      });
    }
    const uploaded = publicIdFromUrl(image.src);
    if (uploaded) await destroyImage(uploaded);
    return { ok: false, error: "We could not set that event's tickets." };
  }

  revalidateConsole("events", gate.business.id);
  revalidatePath("/");
  revalidatePath("/events");
  revalidatePath("/search");
  revalidatePath("/sitemap.xml");

  return { ok: true, data: { id: eventId, slug } };
}

/** Change the price of a ticket tier. */
export async function setTierPrice(input: {
  tierId: string;
  price: number;
}): Promise<BusinessResult<{ price: number }>> {
  if (!Number.isFinite(input.price) || input.price < 0) {
    return { ok: false, error: "Set a price for the tickets." };
  }

  const gate = await requireApproved("events");
  if ("error" in gate) return { ok: false, error: gate.error };

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data: tier, error: tierError } = await client
    .from("event_tiers")
    .select("id, event_id, name, events!inner(seller_user_id, owner_user_id)")
    .eq("id", input.tierId)
    .maybeSingle();

  if (tierError) throw tierError;
  if (!tier) return { ok: false, error: "That ticket is no longer on sale." };

  const owner = tier.events as unknown as
    | { seller_user_id?: string | null; owner_user_id: string }
    | null;
  try {
    assertSellerOwns(owner?.seller_user_id ?? owner?.owner_user_id, gate.userId, "business_owner");
  } catch {
    return { ok: false, error: "That ticket is not yours to change." };
  }

  const price = (tier as { name?: string | null }).name === FREE_TICKET_TYPE ? 0 : Math.round(input.price);

  const { error } = await client
    .from("event_tiers")
    .update({ price })
    .eq("id", input.tierId);

  if (error) return { ok: false, error: "We could not change that price." };

  const refreshed = await refreshEventTotals(client, tier.event_id);
  if (!refreshed) return { ok: false, error: "We could not change that price." };

  revalidateConsole("events");
  revalidatePath("/");
  revalidatePath("/events");
  revalidatePath("/search");

  return { ok: true, data: { price } };
}

/** Put the promoter's offer on, or take it off. */
export async function setEventDiscount(input: {
  eventId: string;
  percent: number;
}): Promise<BusinessResult<{ percent: number }>> {
  const percent = Math.round(input.percent);
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
    return { ok: false, error: "An offer runs between 0 and 100 percent." };
  }

  const gate = await requireApproved("events");
  if ("error" in gate) return { ok: false, error: gate.error };

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data: event, error: eventError } = await client
    .from("events")
    .select("id, seller_user_id, owner_user_id")
    .eq("id", input.eventId)
    .maybeSingle();

  if (eventError) throw eventError;
  if (!event) return { ok: false, error: "That event is no longer here." };
  try {
    assertSellerOwns(
      (event as { seller_user_id?: string | null }).seller_user_id ?? event.owner_user_id,
      gate.userId,
      "business_owner",
    );
  } catch {
    return { ok: false, error: "That event is not yours to change." };
  }

  const { error } = await client
    .from("events")
    .update({ discount_percent: percent })
    .eq("id", input.eventId);

  if (error) return { ok: false, error: "We could not set that offer." };

  revalidateConsole("events");
  revalidatePath("/events");

  return { ok: true, data: { percent } };
}

/* -------------------------------------------------------------------------- */
/* The orders that come in                                                     */
/* -------------------------------------------------------------------------- */

/** Accept an order: the kitchen has it now. */
export async function confirmOrder(input: {
  orderId: string;
}): Promise<BusinessResult<{ status: string }>> {
  const gate = await requireApproved("restaurant");
  if ("error" in gate) return { ok: false, error: gate.error };

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data: order, error: orderError } = await client
    .from("orders")
    .select("id, status, restaurant_id, user_id, reference, number")
    .eq("id", input.orderId)
    .maybeSingle();

  if (orderError) throw orderError;
  if (!order) return { ok: false, error: "That order is no longer here." };

  const kitchen = await ownedKitchen(client, order.restaurant_id, gate.userId);
  if (!kitchen) return { ok: false, error: "That order is not yours to accept." };
  if (order.status === "delivered") {
    return { ok: false, error: "That order has already been delivered." };
  }
  if (order.status !== "awaiting confirmation") {
    return { ok: false, error: "That order has already been accepted." };
  }

  const { error } = await client
    .from("orders")
    .update({ status: "preparing" })
    .eq("id", input.orderId);

  if (error) return { ok: false, error: "We could not accept that order." };

  revalidateConsole("restaurant");

  try {
    await notifyOrderUpdate({
      userId: order.user_id,
      orderId: order.id,
      reference: order.reference || order.number || order.id,
      status: "preparing",
    });
  } catch (error) {
    console.error("[orders] acceptance notification failed", { orderId: order.id, error });
  }

  return { ok: true, data: { status: "preparing" } };
}

/** Send a delivery order out: the kitchen handed it over and it is on the way. */
export async function markOrderOnTheWay(input: {
  orderId: string;
}): Promise<BusinessResult<{ status: string }>> {
  const gate = await requireApproved("restaurant");
  if ("error" in gate) return { ok: false, error: gate.error };

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data: order, error: orderError } = await client
    .from("orders")
    .select("id, status, restaurant_id, fulfilment, user_id, reference, number")
    .eq("id", input.orderId)
    .maybeSingle();

  if (orderError) throw orderError;
  if (!order) return { ok: false, error: "That order is no longer here." };

  const kitchen = await ownedKitchen(client, order.restaurant_id, gate.userId);
  if (!kitchen) return { ok: false, error: "That order is not yours to send out." };
  if (order.status === "delivered") {
    return { ok: false, error: "That order has already been delivered." };
  }
  if (order.status === "awaiting confirmation") {
    return { ok: false, error: "Accept the order before sending it out." };
  }
  if (order.status !== "preparing") {
    return { ok: false, error: "Only a preparing delivery order can go out." };
  }
  if (order.fulfilment !== "delivery") {
    return { ok: false, error: "Only delivery orders can be sent out." };
  }

  const { error } = await client
    .from("orders")
    .update({ status: "on the way" })
    .eq("id", input.orderId);

  if (error) return { ok: false, error: "We could not send that order out." };

  revalidateConsole("restaurant");

  try {
    await notifyOrderUpdate({
      userId: order.user_id,
      orderId: order.id,
      reference: order.reference || order.number || order.id,
      status: "on the way",
    });
  } catch (error) {
    console.error("[orders] on-the-way notification failed", { orderId: order.id, error });
  }

  return { ok: true, data: { status: "on the way" } };
}

/** Close an order: it is done. */
export async function completeOrder(input: {
  orderId: string;
}): Promise<BusinessResult<{ status: string }>> {
  const gate = await requireApproved("restaurant");
  if ("error" in gate) return { ok: false, error: gate.error };

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data: order, error: orderError } = await client
    .from("orders")
    .select("id, status, restaurant_id, user_id, reference, number")
    .eq("id", input.orderId)
    .maybeSingle();

  if (orderError) throw orderError;
  if (!order) return { ok: false, error: "That order is no longer here." };

  const kitchen = await ownedKitchen(client, order.restaurant_id, gate.userId);
  if (!kitchen) return { ok: false, error: "That order is not yours to close." };
  if (order.status === "awaiting confirmation") {
    return { ok: false, error: "Accept the order before completing it." };
  }
  if (order.status === "delivered") {
    return { ok: false, error: "That order has already been delivered." };
  }

  const { error } = await client
    .from("orders")
    .update({ status: "delivered" })
    .eq("id", input.orderId);

  if (error) return { ok: false, error: "We could not close that order." };

  revalidateConsole("restaurant");

  try {
    await notifyCompletion({
      userId: order.user_id,
      refType: "order",
      refId: order.id,
      reference: order.reference || order.number || order.id,
    });
  } catch (error) {
    console.error("[orders] completion notification failed", { orderId: order.id, error });
  }

  return { ok: true, data: { status: "delivered" } };
}

/** Confirm a ticket: the customer is going. */
export async function confirmTicket(input: {
  ticketId: string;
}): Promise<BusinessResult<{ status: string }>> {
  const gate = await requireApproved("events");
  if ("error" in gate) return { ok: false, error: gate.error };

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data: ticket, error: ticketError } = await client
    .from("tickets")
    .select("id, status, event_id, quantity, unit_price_pesewas, payment_reference, events!inner(seller_user_id, owner_user_id)")
    .eq("id", input.ticketId)
    .maybeSingle();

  if (ticketError) throw ticketError;
  if (!ticket) return { ok: false, error: "That ticket is no longer here." };

  const owner = ticket.events as unknown as
    | { seller_user_id?: string | null; owner_user_id: string }
    | null;
  try {
    assertSellerOwns(owner?.seller_user_id ?? owner?.owner_user_id, gate.userId, "business_owner");
  } catch {
    return { ok: false, error: "That ticket is not yours to confirm." };
  }

  if (ticket.unit_price_pesewas > 0) {
    const paymentQuery = ticket.payment_reference
      ? client
          .from("payments")
          .select("amount_pesewas, status")
          .eq("reference", ticket.payment_reference)
      : client.from("payments").select("amount_pesewas, status").eq("ticket_id", ticket.id);
    const { data: payments } = await paymentQuery.in("status", ["success", "cash"]);

    const paid = (payments ?? []).some(
      (payment) => payment.amount_pesewas >= ticket.unit_price_pesewas * ticket.quantity,
    );
    if (!paid) {
      return { ok: false, error: "This ticket has not been paid for yet." };
    }
  }

  const { error } = await client
    .from("tickets")
    .update({ status: "confirmed" })
    .eq("id", input.ticketId)
    .eq("status", "pending");

  if (error) return { ok: false, error: "We could not confirm that ticket." };

  revalidateConsole("events");

  return { ok: true, data: { status: "confirmed" } };
}

/* -------------------------------------------------------------------------- */
/* Product management                                                          */
/* -------------------------------------------------------------------------- */

type DiscountInput = {
  discountPercent?: number;
  discountStartsAt?: string;
  discountEndsAt?: string;
};

function cleanDiscount(
  input: DiscountInput,
): { percent: number; starts: string | null; ends: string | null } | { error: string } {
  const percent = Math.round(input.discountPercent ?? 0);
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
    return { error: "The discount must be a whole number between 0 and 100." };
  }

  const starts = input.discountStartsAt || null;
  const ends = input.discountEndsAt || null;
  if (starts && ends && ends < starts) {
    return { error: "The expiry date must be after the start date." };
  }

  return { percent, starts, ends };
}

function parseTags(value: string): string[] {
  return [...new Set(value.split(",").map((tag) => tag.trim()).filter(Boolean))].slice(0, 8);
}

function discountColumns(discount: { percent: number; starts: string | null; ends: string | null }) {
  return {
    discount_percent: discount.percent,
    discount_starts_at: discount.starts,
    discount_ends_at: discount.ends,
  };
}

/** Add a dish to one owned kitchen. */
export async function createMenuItem(input: {
  businessId: string;
  restaurantId: string;
  name: string;
  description: string;
  tags: string;
  price: number;
  imageSrc?: string;
  imageAlt?: string;
} & DiscountInput): Promise<BusinessResult<{ id: string }>> {
  const name = input.name.trim();
  if (!name) return { ok: false, error: "Give the dish a name." };
  if (!Number.isFinite(input.price) || input.price < 0) {
    return { ok: false, error: "Set a price for the dish." };
  }

  const discount = cleanDiscount(input);
  if ("error" in discount) return { ok: false, error: discount.error };

  const gate = await requireApproved("restaurant", input.businessId);
  if ("error" in gate) return { ok: false, error: gate.error };

  const image = requireOwnedSellerImage(input.imageSrc, gate.userId);
  if (!image.ok) return { ok: false, error: image.error };

  const price = Math.round(input.price);
  const tags = parseTags(input.tags);
  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data: kitchen, error: kitchenError } = await client
    .from("restaurants")
    .select("id, slug, seller_user_id, owner_user_id, business_id")
    .eq("id", input.restaurantId)
    .maybeSingle();

  if (kitchenError) throw kitchenError;
  if (!kitchen || kitchen.business_id !== gate.business.id) {
    return { ok: false, error: "That kitchen is not yours to change." };
  }
  try {
    assertSellerOwns(
      (kitchen as { seller_user_id?: string | null }).seller_user_id ?? kitchen.owner_user_id,
      gate.userId,
      "business_owner",
    );
  } catch {
    return { ok: false, error: "That kitchen is not yours to change." };
  }

  const id = `mi_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
  const { error } = await client.from("menu_items").insert({
    id,
    restaurant_id: input.restaurantId,
    seller_user_id: gate.userId,
    name,
    description: input.description.trim(),
    tagline: "",
    price,
    image_src: image.src,
    image_alt: sellerImageAlt(input.imageAlt, "dish"),
    popular: false,
    vegetarian: false,
    tags,
    ...discountColumns(discount),
  });

  if (error) {
    const uploaded = input.imageSrc ? publicIdFromUrl(input.imageSrc) : null;
    if (uploaded) await destroyImage(uploaded);
    return { ok: false, error: "We could not add that dish. Try again." };
  }

  const { error: sizeError } = await client.from("menu_item_sizes").insert([
    { id: `${id}-regular`, menu_item_id: id, name: "Regular", price, position: 1 },
    {
      id: `${id}-large`,
      menu_item_id: id,
      name: "Large",
      price: Math.round(price * 1.3),
      position: 2,
    },
  ]);

  if (sizeError) return { ok: false, error: "We could not set that dish's portions." };

  revalidateConsole("restaurant", gate.business.id);
  revalidatePath(`/food/${kitchen.slug}`);
  return { ok: true, data: { id } };
}

/** Edit every part of a dish, including its photograph and discount. */
export async function updateMenuItem(input: {
  businessId: string;
  menuItemId: string;
  name: string;
  description: string;
  tags: string;
  price: number;
  imageSrc?: string;
  imageAlt?: string;
} & DiscountInput): Promise<BusinessResult<{ id: string }>> {
  const name = input.name.trim();
  if (!name) return { ok: false, error: "Give the dish a name." };
  if (!Number.isFinite(input.price) || input.price < 0) {
    return { ok: false, error: "Set a price for the dish." };
  }

  const discount = cleanDiscount(input);
  if ("error" in discount) return { ok: false, error: discount.error };

  const gate = await requireApproved("restaurant", input.businessId);
  if ("error" in gate) return { ok: false, error: gate.error };

  const price = Math.round(input.price);
  const tags = parseTags(input.tags);
  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data: item, error: itemError } = await client
    .from("menu_items")
    .select("id, image_src, image_alt, restaurants!inner(seller_user_id, owner_user_id, business_id, slug)")
    .eq("id", input.menuItemId)
    .maybeSingle();

  if (itemError) throw itemError;
  if (!item) return { ok: false, error: "That dish is not yours to change." };
  const owner = Array.isArray(item.restaurants) ? item.restaurants[0] : item.restaurants;
  if (!owner || owner.business_id !== gate.business.id) {
    return { ok: false, error: "That dish is not yours to change." };
  }
  try {
    assertSellerOwns(
      (owner as { seller_user_id?: string | null }).seller_user_id ?? owner.owner_user_id,
      gate.userId,
      "business_owner",
    );
  } catch {
    return { ok: false, error: "That dish is not yours to change." };
  }

  const image = resolveEditedSellerImage(input, item, gate.userId, "dish");
  if (!image.ok) return { ok: false, error: image.error };

  const uploaded = image.isNew ? publicIdFromUrl(image.src) : null;
  const previousPublicId = ownedSellerPublicId(
    typeof item.image_src === "string" ? item.image_src : "",
    gate.userId,
  );
  try {
    await commitImageWrite({
      newPublicId: publicIdFromUrl(image.src),
      uploadedPublicId: uploaded,
      previousPublicId,
      write: async () => {
        const { error } = await client
          .from("menu_items")
          .update({
            name,
            description: input.description.trim(),
            price,
            image_src: image.src,
            image_alt: image.alt,
            tags,
            ...discountColumns(discount),
          })
          .eq("id", input.menuItemId);
        if (error) throw error;
      },
    });
  } catch {
    return { ok: false, error: "We could not save that dish. Try again." };
  }

  await client
    .from("menu_item_sizes")
    .update({ price })
    .eq("menu_item_id", input.menuItemId)
    .eq("position", 1);
  await client
    .from("menu_item_sizes")
    .update({ price: Math.round(price * 1.3) })
    .eq("menu_item_id", input.menuItemId)
    .eq("position", 2);

  revalidateConsole("restaurant", gate.business.id);
  revalidatePath(`/food/${owner.slug}`);
  return { ok: true, data: { id: input.menuItemId } };
}

/** Remove a dish. Past order lines keep their name and lose the reference. */
export async function deleteMenuItem(input: {
  businessId: string;
  menuItemId: string;
}): Promise<BusinessResult<{ id: string }>> {
  const gate = await requireApproved("restaurant", input.businessId);
  if ("error" in gate) return { ok: false, error: gate.error };

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data: item, error: itemError } = await client
    .from("menu_items")
    .select("id, restaurants!inner(seller_user_id, owner_user_id, business_id)")
    .eq("id", input.menuItemId)
    .maybeSingle();

  if (itemError) throw itemError;
  if (!item) return { ok: false, error: "That dish is not yours to change." };
  const owner = Array.isArray(item.restaurants) ? item.restaurants[0] : item.restaurants;
  if (!owner || owner.business_id !== gate.business.id) {
    return { ok: false, error: "That dish is not yours to change." };
  }
  try {
    assertSellerOwns(
      (owner as { seller_user_id?: string | null }).seller_user_id ?? owner.owner_user_id,
      gate.userId,
      "business_owner",
    );
  } catch {
    return { ok: false, error: "That dish is not yours to change." };
  }

  const { error } = await client.from("menu_items").delete().eq("id", input.menuItemId);
  if (error) return { ok: false, error: "We could not remove that dish. Try again." };

  revalidateConsole("restaurant", gate.business.id);
  return { ok: true, data: { id: input.menuItemId } };
}

/** Edit an event's public details. */
export async function updateEvent(input: {
  businessId: string;
  eventId: string;
  title: string;
  subtitle?: string;
  venue: string;
  neighbourhood: string;
  city: string;
  date: string;
  endDate?: string;
  startTime: string;
  endTime: string;
  categories?: string[];
  imageSrc?: string;
  imageAlt?: string;
}): Promise<BusinessResult<{ id: string }>> {
  const title = input.title.trim();
  if (!title) return { ok: false, error: "Give the event a name." };
  if (!input.venue.trim()) return { ok: false, error: "Where is it happening?" };
  const city = input.city.trim();
  if (!city) return { ok: false, error: "Tell customers which city this is in." };

  const schedule = normalizeEventSchedule(input);
  if (!schedule.ok) return { ok: false, error: schedule.error };

  let categories: string[] | undefined;
  if (input.categories !== undefined) {
    const categoryResult = normalizeEventCategories(input.categories);
    if (!categoryResult.ok) return { ok: false, error: categoryResult.error };
    categories = categoryResult.categories;
  }

  const subtitle = input.subtitle?.trim();

  const gate = await requireApproved("events", input.businessId);
  if ("error" in gate) return { ok: false, error: gate.error };

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data: event, error: eventError } = await client
    .from("events")
    .select("id, slug, seller_user_id, owner_user_id, business_id, image_src, image_alt")
    .eq("id", input.eventId)
    .maybeSingle();

  if (eventError) throw eventError;
  if (!event || event.business_id !== gate.business.id) {
    return { ok: false, error: "That event is not yours to change." };
  }
  try {
    assertSellerOwns(
      (event as { seller_user_id?: string | null }).seller_user_id ?? event.owner_user_id,
      gate.userId,
      "business_owner",
    );
  } catch {
    return { ok: false, error: "That event is not yours to change." };
  }

  const image = resolveEditedSellerImage(input, event, gate.userId, "event");
  if (!image.ok) return { ok: false, error: image.error };

  try {
    await commitImageWrite({
      newPublicId: publicIdFromUrl(image.src),
      uploadedPublicId: image.isNew ? publicIdFromUrl(image.src) : null,
      previousPublicId: ownedSellerPublicId(event.image_src, gate.userId),
      write: async () => {
        const patch: Record<string, unknown> = {
          title,
          venue: input.venue.trim(),
          neighbourhood: input.neighbourhood.trim(),
          city,
          event_date: schedule.date,
          end_date: schedule.endDate,
          start_time: schedule.startTime,
          end_time: schedule.endTime,
          image_src: image.src,
          image_alt: image.alt,
        };
        if (subtitle !== undefined) patch.subtitle = subtitle;
        if (categories !== undefined) patch.categories = categories;

        const { error } = await client
          .from("events")
          .update(patch)
          .eq("id", input.eventId);
        if (error) throw error;
      },
    });
  } catch {
    return { ok: false, error: "We could not save that event. Try again." };
  }

  revalidateConsole("events", gate.business.id);
  revalidatePath("/");
  revalidatePath("/events");
  revalidatePath("/search");
  revalidatePath(`/events/${event.slug}`);
  revalidatePath("/sitemap.xml");
  return { ok: true, data: { id: event.id } };
}

/** Take an event off the live list without losing its ticket history. */
export async function closeEvent(input: {
  businessId: string;
  eventId: string;
}): Promise<BusinessResult<{ id: string }>> {
  const gate = await requireApproved("events", input.businessId);
  if ("error" in gate) return { ok: false, error: gate.error };

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data: event, error: eventError } = await client
    .from("events")
    .select("id, slug, closed_at, seller_user_id, owner_user_id, business_id")
    .eq("id", input.eventId)
    .maybeSingle();

  if (eventError) throw eventError;
  if (!event || event.business_id !== gate.business.id) {
    return { ok: false, error: "That event is not yours to change." };
  }
  try {
    assertSellerOwns(
      (event as { seller_user_id?: string | null; closed_at?: string | null }).seller_user_id ??
        event.owner_user_id,
      gate.userId,
      "business_owner",
    );
  } catch {
    return { ok: false, error: "That event is not yours to change." };
  }

  if ((event as { closed_at?: string | null }).closed_at) {
    return { ok: true, data: { id: event.id } };
  }

  const { error } = await client
    .from("events")
    .update({
      closed_at: new Date().toISOString(),
      live: false,
      featured: false,
      trending: false,
    })
    .eq("id", input.eventId);

  if (error) return { ok: false, error: "We could not close that event. Try again." };

  revalidateConsole("events", gate.business.id);
  revalidatePath("/");
  revalidatePath("/events");
  revalidatePath("/search");
  revalidatePath(`/events/${event.slug}`);
  revalidatePath("/sitemap.xml");
  return { ok: true, data: { id: event.id } };
}

/** Edit a ticket tier's price, room and discount. */
export async function updateTicketTier(input: {
  businessId: string;
  tierId: string;
  name: string;
  price: number;
  available: number;
  unlimited?: boolean;
  salesClosed?: boolean;
} & DiscountInput): Promise<BusinessResult<{ id: string }>> {
  const name = input.name.trim();
  if (!name) return { ok: false, error: "Give the ticket a name." };
  if (!Number.isFinite(input.price) || input.price < 0) {
    return { ok: false, error: "Set a price for the tickets." };
  }
  const unlimited = input.unlimited === true;
  if (!unlimited && (!Number.isFinite(input.available) || input.available < 0)) {
    return { ok: false, error: "Set how many tickets are available for this type." };
  }

  const discount = cleanDiscount(input);
  if ("error" in discount) return { ok: false, error: discount.error };

  const gate = await requireApproved("events", input.businessId);
  if ("error" in gate) return { ok: false, error: gate.error };

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data: tier, error: tierError } = await client
    .from("event_tiers")
    .select("id, event_id, events!inner(seller_user_id, owner_user_id, business_id)")
    .eq("id", input.tierId)
    .maybeSingle();

  if (tierError) throw tierError;
  if (!tier) return { ok: false, error: "That ticket is not yours to change." };
  const owner = Array.isArray(tier.events) ? tier.events[0] : tier.events;
  if (!owner || owner.business_id !== gate.business.id) {
    return { ok: false, error: "That ticket is not yours to change." };
  }
  try {
    assertSellerOwns(
      (owner as { seller_user_id?: string | null }).seller_user_id ?? owner.owner_user_id,
      gate.userId,
      "business_owner",
    );
  } catch {
    return { ok: false, error: "That ticket is not yours to change." };
  }

  const { error } = await client
    .from("event_tiers")
    .update({
      name,
      price: name === FREE_TICKET_TYPE ? 0 : Math.round(input.price),
      available: unlimited ? 0 : Math.max(0, Math.round(input.available)),
      unlimited,
      sales_closed: input.salesClosed ?? false,
      ...discountColumns(discount),
    })
    .eq("id", input.tierId);

  if (error) return { ok: false, error: "We could not save that ticket. Try again." };

  const refreshed = await refreshEventTotals(client, tier.event_id);
  if (!refreshed) return { ok: false, error: "We could not save that ticket. Try again." };

  revalidateConsole("events", gate.business.id);
  revalidatePath("/");
  revalidatePath("/events");
  revalidatePath("/search");
  return { ok: true, data: { id: input.tierId } };
}

/** Remove a ticket tier. Sold tickets keep their name and lose the reference. */
export async function deleteTicketTier(input: {
  businessId: string;
  tierId: string;
}): Promise<BusinessResult<{ id: string }>> {
  const gate = await requireApproved("events", input.businessId);
  if ("error" in gate) return { ok: false, error: gate.error };

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data: tier, error: tierError } = await client
    .from("event_tiers")
    .select("id, event_id, events!inner(seller_user_id, owner_user_id, business_id)")
    .eq("id", input.tierId)
    .maybeSingle();

  if (tierError) throw tierError;
  if (!tier) return { ok: false, error: "That ticket is not yours to change." };
  const owner = Array.isArray(tier.events) ? tier.events[0] : tier.events;
  if (!owner || owner.business_id !== gate.business.id) {
    return { ok: false, error: "That ticket is not yours to change." };
  }
  try {
    assertSellerOwns(
      (owner as { seller_user_id?: string | null }).seller_user_id ?? owner.owner_user_id,
      gate.userId,
      "business_owner",
    );
  } catch {
    return { ok: false, error: "That ticket is not yours to change." };
  }

  const { data: siblings, error: siblingError } = await client
    .from("event_tiers")
    .select("id")
    .eq("event_id", tier.event_id);
  if (siblingError) throw siblingError;
  if ((siblings ?? []).length <= 1) {
    return { ok: false, error: "An event needs at least one ticket type." };
  }

  const { error } = await client.from("event_tiers").delete().eq("id", input.tierId);
  if (error) return { ok: false, error: "We could not remove that ticket. Try again." };

  const refreshed = await refreshEventTotals(client, tier.event_id);
  if (!refreshed) return { ok: false, error: "We could not remove that ticket. Try again." };

  revalidateConsole("events", gate.business.id);
  revalidatePath("/");
  revalidatePath("/events");
  revalidatePath("/search");
  return { ok: true, data: { id: input.tierId } };
}

/* -------------------------------------------------------------------------- */
/* Settlement                                                                  */
/* -------------------------------------------------------------------------- */

/** The GHS banks and mobile-money providers Paystack can pay. */
export async function getSettlementBanks(): Promise<
  { banks: { code: string; name: string }[]; momo: { code: string; name: string }[] }
> {
  return listPaystackBanks();
}

/** Registers the account a business is paid through and verifies it. */
export async function saveSettlementDetails(input: {
  kind: ConsoleKind;
  businessId: string;
  bankCode: string;
  accountNumber: string;
  type: "mobile_money" | "nuban";
  accountName: string;
}): Promise<BusinessResult<{ settlement: SettlementSummary }>> {
  const owner = await requireApproved(input.kind, input.businessId);
  if ("error" in owner) return { ok: false, error: owner.error };
  if (input.type !== "mobile_money" && input.type !== "nuban") {
    return { ok: false, error: "Choose Mobile Money or a bank account." };
  }

  const code = input.bankCode.trim();
  const account = input.accountNumber.replace(/\D/g, "");
  if (!code || account.length < 9 || account.length > 15) {
    return { ok: false, error: "Choose a provider and enter a valid account number." };
  }

  const result = await createTransferRecipient({
    type: input.type,
    name: input.accountName.trim() || owner.business.name,
    accountNumber: account,
    bankCode: code,
  });

  if (!result.ok || !result.recipientCode) {
    return { ok: false, error: result.message || "We could not verify that account." };
  }

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const saved = {
    settlement_bank: code,
    settlement_account: account.slice(-4),
    settlement_type: input.type,
    transfer_recipient_code: result.recipientCode,
    settlement_verified: true,
  };

  const { error } = await client
    .from("businesses")
    .update(saved)
    .eq("id", input.businessId);

  if (error) return { ok: false, error: "We could not save those payment details." };

  revalidateConsole(input.kind, owner.business.id);
  return { ok: true, data: { settlement: settlementSummaryFromRow(saved) } };
}

export type SellerPayoutEntry = {
  id: string;
  amountPesewas: number;
  status: "pending" | "processing" | "paid" | "failed";
  reason: string;
  createdAt: string;
  paidAt: string | null;
};

export type SellerWithdrawal = {
  availablePesewas: number;
  processingPesewas: number;
  paidPesewas: number;
  ready: boolean;
  recent: SellerPayoutEntry[];
};

type SellerSummaryRow = {
  available_pesewas: number | string;
  processing_pesewas: number | string;
  paid_pesewas: number | string;
  ready: boolean;
  recent: {
    id: string;
    amount_pesewas: number | string;
    status: SellerPayoutEntry["status"];
    reason: string;
    created_at: string;
    paid_at: string | null;
  }[];
};

function toSellerWithdrawal(row: SellerSummaryRow): SellerWithdrawal {
  return {
    availablePesewas: Number(row.available_pesewas ?? 0),
    processingPesewas: Number(row.processing_pesewas ?? 0),
    paidPesewas: Number(row.paid_pesewas ?? 0),
    ready: Boolean(row.ready),
    recent: (row.recent ?? []).map((entry) => ({
      id: entry.id,
      amountPesewas: Number(entry.amount_pesewas ?? 0),
      status: entry.status,
      reason: entry.reason ?? "",
      createdAt: entry.created_at,
      paidAt: entry.paid_at ?? null,
    })),
  };
}

/** A business's exact withdrawable balance and recent payout states. */
export async function getSellerWithdrawal(input: {
  kind: ConsoleKind;
  businessId: string;
}): Promise<BusinessResult<SellerWithdrawal>> {
  const gate = await requireApproved(input.kind, input.businessId);
  if ("error" in gate) return { ok: false, error: gate.error };

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data, error } = await client.rpc("seller_withdrawal_summary", {
    p_business_id: input.businessId,
    p_user_id: gate.userId,
  });
  if (error) throw error;

  return { ok: true, data: toSellerWithdrawal(data as unknown as SellerSummaryRow) };
}

/**
 * Withdraws every pending seller payout for one approved business.
 *
 * The database claims the exact expected balance in one locked write before
 * Paystack is called, so two simultaneous clicks cannot transfer twice and a
 * failed transfer returns the balance to pending for a safe retry.
 */
export async function withdrawSellerBalance(input: {
  kind: ConsoleKind;
  businessId: string;
  expectedAmountPesewas: number;
}): Promise<BusinessResult<{ amountPesewas: number; transferCode: string | null }>> {
  const gate = await requireApproved(input.kind, input.businessId);
  if ("error" in gate) return { ok: false, error: gate.error };

  if (!paystackConfigured()) {
    return { ok: false, error: "Payouts are not configured right now. Please try again later." };
  }

  const expected = Number(input.expectedAmountPesewas);
  if (!Number.isInteger(expected) || expected < 100) {
    return { ok: false, error: "The minimum withdrawal is GHC1." };
  }

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const transferReference = newReference();
  const { data: claimed, error: claimError } = await client.rpc("claim_seller_payouts", {
    p_business_id: input.businessId,
    p_user_id: gate.userId,
    p_expected_amount_pesewas: expected,
    p_transfer_reference: transferReference,
  });
  if (claimError) {
    return { ok: false, error: claimError.message || "We could not claim your balance." };
  }

  const amountPesewas = Number((claimed as { amount_pesewas: number }).amount_pesewas);
  const payoutIds = (claimed as { payout_ids: string[] }).payout_ids ?? [];

  const { data: business } = await client
    .from("businesses")
    .select("transfer_recipient_code, name")
    .eq("id", input.businessId)
    .eq("user_id", gate.userId)
    .maybeSingle();

  const recipient = business?.transfer_recipient_code;
  if (!recipient) {
    await client.rpc("restore_seller_payouts", {
      p_payout_ids: payoutIds,
      p_reason: "Payout account missing",
    });
    return { ok: false, error: "Verify a payout account before withdrawing." };
  }

  let transfer: Awaited<ReturnType<typeof requestTransfer>>;
  try {
    transfer = await requestTransfer({
      recipient,
      amountPesewas,
      reason: `Seller payout — ${business?.name ?? "ScalDive"}`,
      reference: transferReference,
    });
  } catch {
    // The provider may have accepted the transfer even though the response was
    // lost. Keep the rows processing with their reference for reconciliation.
    console.error("[withdrawals] transfer request failed");
    return {
      ok: false,
      error: "We could not confirm that withdrawal. Check your payout history before trying again.",
    };
  }

  if (!transfer.ok || transfer.status === "failed" || transfer.status === "reversed") {
    await client.rpc("restore_seller_payouts", {
      p_payout_ids: payoutIds,
      p_reason: transfer.message || "Transfer failed",
    });
    return { ok: false, error: transfer.message || "We could not send that withdrawal. Please try again." };
  }

  await client.rpc("record_seller_payout_result", {
    p_payout_ids: payoutIds,
    p_transfer_code: transfer.transferCode ?? "",
    p_recipient_code: recipient,
    p_paid: transfer.status === "success",
  });

  revalidateConsole(input.kind, input.businessId);
  return { ok: true, data: { amountPesewas, transferCode: transfer.transferCode ?? null } };
}

/* -------------------------------------------------------------------------- */
/* Sold-out requests and commission                                           */
/* -------------------------------------------------------------------------- */

/** Resolve a sold-out request from the planner's console. */
export async function decideTicketRequest(input: {
  requestId: string;
  status: "fulfilled" | "declined";
}): Promise<BusinessResult<{ status: string }>> {
  const gate = await requireApproved("events");
  if ("error" in gate) return { ok: false, error: gate.error };

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data: request } = await client
    .from("ticket_requests")
    .select("id, events!inner(seller_user_id, owner_user_id, business_id)")
    .eq("id", input.requestId)
    .maybeSingle();

  const owner = Array.isArray(request?.events) ? request?.events[0] : request?.events;
  try {
    assertSellerOwns(
      (owner as { seller_user_id?: string | null } | null)?.seller_user_id ?? owner?.owner_user_id,
      gate.userId,
      "business_owner",
    );
  } catch {
    return { ok: false, error: "That request is not yours to decide." };
  }

  const { error } = await client
    .from("ticket_requests")
    .update({ status: input.status, decided_at: new Date().toISOString() })
    .eq("id", input.requestId);

  if (error) return { ok: false, error: "We could not save that decision." };

  revalidateConsole("events", gate.business.id);
  return { ok: true, data: { status: input.status } };
}

/** Starts a Paystack charge for the commission owed by this planner. */
export async function payCommission(input: {
  paymentId: string;
  businessId: string;
}): Promise<BusinessResult<{ checkoutUrl: string | null }>> {
  const gate = await requireApproved("events", input.businessId);
  if ("error" in gate) return { ok: false, error: gate.error };

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data: charge } = await client
    .from("payments")
    .select("id, payer_user_id, business_id, status")
    .eq("id", input.paymentId)
    .maybeSingle();

  if (
    !charge ||
    charge.payer_user_id !== gate.userId ||
    charge.business_id !== gate.business.id
  ) {
    return { ok: false, error: "That charge does not belong to your business." };
  }
  if (charge.status === "success") {
    return { ok: false, error: "That commission is already settled." };
  }

  const identity = await currentClerkIdentity();
  const result = await startCommissionCheckout({
    paymentId: input.paymentId,
    email: identity?.email ?? "",
  });

  if (!result.ok) return { ok: false, error: result.error ?? "Payment could not start." };

  return { ok: true, data: { checkoutUrl: result.checkoutUrl } };
}

/* -------------------------------------------------------------------------- */
/* Archiving                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Archive owned businesses without deleting their history.
 *
 * Orders, tickets, products and settlement rows stay attached to the business;
 * public discovery and the owner's consoles simply stop listing it. The
 * database function checks ownership and closes any linked events atomically.
 */
export async function archiveBusinesses(input: {
  businessIds: string[];
  confirm: boolean;
}): Promise<BusinessResult<{ archivedIds: string[]; remaining: number }>> {
  if (input.confirm !== true) {
    return { ok: false, error: "Confirm that you want to delete this business." };
  }

  const businessIds = [
    ...new Set(input.businessIds.map((id) => id.trim()).filter(Boolean)),
  ];
  if (businessIds.length === 0) {
    return { ok: false, error: "Choose a business to delete." };
  }

  const userId = await currentUserId();
  if (!userId) return { ok: false, error: "Sign in to manage your business." };

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data, error } = await client.rpc("archive_businesses", {
    p_business_ids: businessIds,
    p_owner_user_id: userId,
  });

  if (error) {
    return {
      ok: false,
      error: error.message || "We could not delete that business. Try again.",
    };
  }

  const result = (data ?? {}) as { archivedIds?: unknown; remaining?: unknown };
  const archivedIds = Array.isArray(result.archivedIds)
    ? result.archivedIds.filter((id): id is string => typeof id === "string")
    : [];
  const remaining =
    typeof result.remaining === "number" && Number.isFinite(result.remaining)
      ? result.remaining
      : 0;

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/businesses");
  revalidatePath("/dashboard/notifications");
  revalidatePath("/dashboard/restaurant");
  revalidatePath("/dashboard/events");
  revalidatePath("/business/apply");
  revalidatePath("/");
  revalidatePath("/food");
  revalidatePath("/events");
  revalidatePath("/search");
  revalidatePath("/sitemap.xml");

  return { ok: true, data: { archivedIds, remaining } };
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Refresh the console.
 *
 * The hub and the two consoles are separate routes, so a write refreshes the
 * hub and the console that owns the change - otherwise the manager would
 * press "Accept the order" and still see it waiting.
 */
function revalidateConsole(kind: BusinessKind, businessId?: string): void {
  const base = kind === "events" ? "/dashboard/events" : "/dashboard/restaurant";
  revalidatePath("/dashboard");
  revalidatePath(base);
  if (businessId) {
    revalidatePath(`${base}/${businessId}`);
    revalidatePath(`${base}/${businessId}/settlement`);
  }
}

async function ownedKitchen(
  client: NonNullable<ReturnType<typeof createAdminClient>>,
  restaurantId: string,
  userId: string,
): Promise<boolean> {
  const { data, error } = await client
    .from("restaurants")
    .select("seller_user_id, owner_user_id")
    .eq("id", restaurantId)
    .maybeSingle();

  if (error) throw error;
  try {
    assertSellerOwns(
      (data as { seller_user_id?: string | null } | null)?.seller_user_id ?? data?.owner_user_id,
      userId,
      "business_owner",
    );
  } catch {
    return false;
  }
  return true;
}
