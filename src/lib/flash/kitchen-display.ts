import { cedis, distance, minutes } from "./format";
import { deliveryQuote } from "./pricing";
import type { Restaurant } from "./types";

export const NEW_KITCHEN_ETA_MINUTES = 30;
export const KITCHEN_ETA_FALLBACK = "Faster delivery";
export const KITCHEN_DELIVERY_FALLBACK = "Delivery available";
export const KITCHEN_DELIVERY_AVAILABLE = "Available";
export const KITCHEN_DELIVERY_NOTE = "Fee confirmed at checkout";
export const KITCHEN_TRUST_LABEL = "Trusted";
export const KITCHEN_TRUST_NOTE = "New on ScalDive";

const FALLBACK_CITY = "Wa";

export type KitchenDisplaySource = Pick<
  Restaurant,
  "rating" | "ratingCount" | "etaMinutes" | "deliveryFee" | "distanceKm" | "neighbourhood" | "city"
>;

export function hasKitchenRating(
  kitchen: Pick<KitchenDisplaySource, "rating" | "ratingCount">,
): boolean {
  return kitchen.rating > 0 && kitchen.ratingCount > 0;
}

export function kitchenCity(kitchen: Pick<KitchenDisplaySource, "city">): string {
  return kitchen.city.trim() || FALLBACK_CITY;
}

export function kitchenNeighbourhood(
  kitchen: Pick<KitchenDisplaySource, "neighbourhood" | "city">,
): string {
  const neighbourhood = kitchen.neighbourhood.trim();
  return neighbourhood || `Anywhere in ${kitchenCity(kitchen)}`;
}

export function kitchenPlace(
  kitchen: Pick<KitchenDisplaySource, "neighbourhood" | "city">,
): string {
  const neighbourhood = kitchen.neighbourhood.trim();
  const city = kitchen.city.trim();
  if (!neighbourhood) return `Anywhere in ${city || FALLBACK_CITY}`;
  if (!city || city.toLowerCase() === neighbourhood.toLowerCase()) return neighbourhood;
  return `${neighbourhood}, ${city}`;
}

export function kitchenDistanceAway(kitchen: Pick<KitchenDisplaySource, "distanceKm">): string | null {
  return kitchen.distanceKm > 0 ? `${distance(kitchen.distanceKm)} away` : null;
}

export function kitchenDistanceLabel(kitchen: Pick<KitchenDisplaySource, "distanceKm">): string | null {
  return kitchen.distanceKm > 0 ? distance(kitchen.distanceKm) : null;
}

export function kitchenEtaLabel(
  kitchen: Pick<KitchenDisplaySource, "etaMinutes" | "rating" | "ratingCount">,
): string {
  if (kitchen.etaMinutes <= 0) return KITCHEN_ETA_FALLBACK;
  if (!hasKitchenRating(kitchen) && kitchen.etaMinutes === NEW_KITCHEN_ETA_MINUTES) {
    return KITCHEN_ETA_FALLBACK;
  }
  return minutes(kitchen.etaMinutes);
}

export function kitchenEtaDeliveryLabel(
  kitchen: Pick<KitchenDisplaySource, "etaMinutes" | "rating" | "ratingCount">,
): string {
  const eta = kitchenEtaLabel(kitchen);
  return eta === KITCHEN_ETA_FALLBACK ? eta : `${eta} delivery`;
}

export function kitchenDeliveryQuote(
  kitchen: Pick<KitchenDisplaySource, "deliveryFee" | "distanceKm">,
): number {
  return deliveryQuote({ deliveryFee: kitchen.deliveryFee, distanceKm: kitchen.distanceKm });
}

function deliveryIsQuoted(kitchen: Pick<KitchenDisplaySource, "deliveryFee" | "distanceKm">): boolean {
  return kitchen.deliveryFee > 0 || kitchen.distanceKm > 0;
}

export function kitchenDeliveryValue(
  kitchen: Pick<KitchenDisplaySource, "deliveryFee" | "distanceKm">,
): string {
  if (!deliveryIsQuoted(kitchen)) return KITCHEN_DELIVERY_AVAILABLE;
  const quote = kitchenDeliveryQuote(kitchen);
  return quote <= 0 ? "Free" : cedis(quote);
}

export function kitchenDeliverySummary(
  kitchen: Pick<KitchenDisplaySource, "deliveryFee" | "distanceKm">,
): string {
  if (!deliveryIsQuoted(kitchen)) return KITCHEN_DELIVERY_FALLBACK;
  const quote = kitchenDeliveryQuote(kitchen);
  return quote <= 0 ? "Free delivery" : `${cedis(quote)} delivery`;
}

export function kitchenDeliveryDetail(
  kitchen: Pick<KitchenDisplaySource, "deliveryFee" | "distanceKm">,
): string {
  if (!deliveryIsQuoted(kitchen)) return KITCHEN_DELIVERY_FALLBACK;
  const quote = kitchenDeliveryQuote(kitchen);
  return quote <= 0 ? "Free delivery" : `Delivery ${cedis(quote)}`;
}

export function kitchenDeliveryNote(
  kitchen: Pick<KitchenDisplaySource, "deliveryFee" | "distanceKm">,
): string | null {
  return deliveryIsQuoted(kitchen) ? null : KITCHEN_DELIVERY_NOTE;
}
