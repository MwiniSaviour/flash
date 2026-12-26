import type { SavedPlace } from "./types";

/**
 * A destination is only suggested back to a rider after they have booked more
 * than three rides there. One-off and cancelled trips are not habits.
 */
export const FREQUENT_RIDE_MIN_BOOKINGS = 4;
export const MAX_RIDE_DESTINATION_SUGGESTIONS = 6;

export interface RideDestinationBooking {
  dropoff: string;
  status?: string | null;
}

function normalizePlace(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

function cleanPlace(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

function shortLabel(dropoff: string): string {
  const [first] = dropoff.split(",");
  return first?.trim() || dropoff;
}

/**
 * Destinations the customer has booked more than three times, most-booked
 * first. Cancelled rides do not count, and blank drop-offs are ignored.
 */
export function frequentRideDestinations(
  bookings: readonly RideDestinationBooking[],
  minBookings = FREQUENT_RIDE_MIN_BOOKINGS,
): SavedPlace[] {
  const threshold = Math.max(1, Math.floor(minBookings));
  const grouped = new Map<string, { detail: string; count: number }>();

  for (const booking of bookings) {
    if ((booking.status ?? "").toLowerCase() === "cancelled") continue;

    const detail = cleanPlace(booking.dropoff);
    const key = normalizePlace(detail);
    if (!key) continue;

    const existing = grouped.get(key);
    if (existing) {
      existing.count += 1;
    } else {
      grouped.set(key, { detail, count: 1 });
    }
  }

  return [...grouped.values()]
    .filter((entry) => entry.count >= threshold)
    .sort((a, b) => b.count - a.count || a.detail.localeCompare(b.detail))
    .slice(0, MAX_RIDE_DESTINATION_SUGGESTIONS)
    .map((entry, index) => ({
      id: `ride-suggestion-${index + 1}`,
      label: shortLabel(entry.detail),
      detail: entry.detail,
    }));
}
