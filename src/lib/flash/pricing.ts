import { DEMO_TODAY } from "./format";
import type { Fulfilment, MenuItem, TicketTier } from "./types";

type Discountable = Pick<
  MenuItem & TicketTier,
  "discountPercent" | "discountStartsAt" | "discountEndsAt"
>;

export type DiscountState = "none" | "scheduled" | "active" | "expired";

/**
 * What an order costs to get there.
 *
 * A kitchen's base fee covers the first few kilometres across Wa. Beyond
 * that the rider rides further, so the customer pays for the extra distance —
 * the same journey from a kitchen in Airport Residential costs more than one
 * from Osu. Collecting the order at the kitchen costs nothing: nobody rides
 * anywhere.
 */

/** The kilometres the base fee covers. */
export const DELIVERY_BASE_KM = 3;

/** What each kilometre beyond the base costs. */
export const DELIVERY_PER_KM = 2;

/**
 * How much dearer each ride class is than the base per-kilometre rate. These
 * are ratios, not prices - the price comes from distance and the admin rate.
 */
const RIDE_CLASS_FACTOR: Record<string, number> = {
  "flash-bike": 1,
  "flash-go": 1.5,
  "flash-xl": 1.7,
  "flash-comfort": 2.1,
};

/**
 * The distance rates the superadmin can change. They are a subset of
 * PlatformSettings so the same object can be passed straight through, and a
 * plain shape so the booking UI (a client component) can carry them as props.
 */
export type TransportRates = {
  ridePerKmPesewas: number;
  parcelPerKmPesewas: number;
  deliveryPerKmPesewas: number;
  deliveryBaseKm: number;
};

/** Defaults mirroring DEMO_SETTINGS, used when no database is connected. */
export const demoTransportRates: TransportRates = {
  ridePerKmPesewas: 100,
  parcelPerKmPesewas: 100,
  deliveryPerKmPesewas: 200,
  deliveryBaseKm: 3,
};

/** The delivery charge for a journey, in whole cedis. */
export function deliveryFeeFor(
  distanceKm: number,
  baseFee: number,
  fulfilment: Fulfilment = "delivery",
  perKmPesewas = DELIVERY_PER_KM * 100,
  baseKm = DELIVERY_BASE_KM,
): number {
  if (fulfilment !== "delivery") return 0;

  const extraKm = Math.max(0, Math.ceil(distanceKm) - baseKm);
  return baseFee + Math.round((extraKm * perKmPesewas) / 100);
}

/** The delivery charge for a kitchen, in whole cedis. */
export function deliveryQuote(
  kitchen: { deliveryFee: number; distanceKm: number },
  fulfilment: Fulfilment = "delivery",
  rates: TransportRates = demoTransportRates,
): number {
  return deliveryFeeFor(
    kitchen.distanceKm,
    kitchen.deliveryFee,
    fulfilment,
    rates.deliveryPerKmPesewas,
    rates.deliveryBaseKm,
  );
}

/**
 * A ride's fare per passenger: whole kilometres travelled × the per-kilometre
 * rate, scaled by the class, then charged for everyone in the party. A class
 * has no fixed base price, so an 11 km trip is about GHC11 per passenger in a
 * keke instead of a base fare plus a surcharge.
 */
export function rideFareCedis(
  classId: string,
  distanceKm: number,
  rates: TransportRates = demoTransportRates,
  passengers = 1,
): number {
  const factor = RIDE_CLASS_FACTOR[classId] ?? 1;
  const kilometres = Math.max(1, Math.floor(distanceKm));
  const unitFare = Math.round((kilometres * rates.ridePerKmPesewas * factor) / 100);
  const partySize = Math.max(1, Number.isFinite(passengers) ? Math.floor(passengers) : 1);
  return unitFare * partySize;
}

/** A parcel's fare: whole km × per-km rate × type and size, with no base add-on. */
export function parcelFareCedis(
  fareFactor: number,
  sizeMultiplier: number,
  distanceKm: number,
  rates: TransportRates = demoTransportRates,
): number {
  const kilometres = Math.max(1, Math.floor(distanceKm));
  return Math.round((kilometres * rates.parcelPerKmPesewas * fareFactor * sizeMultiplier) / 100);
}

/** What a discount takes off, in whole cedis. */
export function discountOn(subtotal: number, percent: number): number {
  if (percent <= 0) return 0;
  return Math.round((subtotal * percent) / 100);
}

/** The label a discount carries. */
export function discountLabel(percent: number): string {
  return `${percent}% off`;
}

/**
 * Where a product's discount stands on a given day.
 *
 * A discount with no window is active as soon as it has a percent; a start
 * date in the future schedules it and an end date in the past expires it.
 * The caller passes the day so the console and the storefront agree on "today".
 */
export function discountState(item: Discountable, today: string = DEMO_TODAY): DiscountState {
  const percent = item.discountPercent ?? 0;
  if (percent <= 0) return "none";
  if (item.discountStartsAt && item.discountStartsAt > today) return "scheduled";
  if (item.discountEndsAt && item.discountEndsAt < today) return "expired";
  return "active";
}

/** The percentage a product actually gives today, before any rounding. */
export function activeDiscountPercent(
  item: Discountable,
  today: string = DEMO_TODAY,
): number {
  return discountState(item, today) === "active" ? (item.discountPercent ?? 0) : 0;
}

/** A price with the product's active discount taken off, in whole cedis. */
export function priceAfterDiscount(
  price: number,
  item: Discountable,
  today: string = DEMO_TODAY,
): number {
  return price - discountOn(price, activeDiscountPercent(item, today));
}

/** A short human label for a discount's schedule. */
export function discountWindow(
  item: Discountable,
  today: string = DEMO_TODAY,
): string {
  const state = discountState(item, today);
  if (state === "none") return "No discount";
  if (state === "scheduled") return `Starts ${item.discountStartsAt}`;
  if (state === "expired") return `Ended ${item.discountEndsAt}`;
  if (item.discountEndsAt) return `Until ${item.discountEndsAt}`;
  return "No expiry";
}

/** How the order reaches the customer, in the words the screen uses. */
export const FULFILMENT_LABEL: Record<Fulfilment, string> = {
  delivery: "Delivery",
  pickup: "Pick up",
  dine_in: "Dine in",
};
