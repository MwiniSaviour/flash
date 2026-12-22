import "server-only";

import {
  getActiveOrder,
  getCurrentUser,
  getEventBySlug,
  getSavedPlaces,
  getRestaurantBySlug,
  getRideQuote,
  getTrendingEvents,
  getTrendingRestaurants,
  getUpcomingEvents,
  listActivePromoBanners,
  listDeliveries,
  listEvents,
  listPastDeliveries,
  listRestaurants,
} from "@/lib/flash/repository";
import { rideQuote as demoRideQuote } from "@/lib/flash/data/rides";

/**
 * Public pages have to stay fetchable by crawlers. A paused database returns an
 * empty catalogue — never invented rows. Rides are the one catalogue whose
 * quote is a fare model, so its seeded classes remain available as a fallback.
 */
async function safe<T>(read: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await read();
  } catch {
    return fallback;
  }
}

export const publicReads = {
  events: () => safe(() => listEvents(), []),
  upcomingEvents: () => safe(() => getUpcomingEvents(), []),
  trendingEvents: (limit: number) => safe(() => getTrendingEvents(limit), []),
  restaurants: () => safe(() => listRestaurants(), []),
  promoBanners: () => safe(() => listActivePromoBanners(), []),
  trendingRestaurants: (limit: number) => safe(() => getTrendingRestaurants(limit), []),
  rideQuote: () => safe(() => getRideQuote(), demoRideQuote),
  currentUser: () => safe(() => getCurrentUser(), null),
  savedPlaces: () => safe(() => getSavedPlaces(), []),
  deliveries: () => safe(() => listDeliveries(), []),
  pastDeliveries: () => safe(() => listPastDeliveries(), []),
  activeOrder: () => safe(() => getActiveOrder(), undefined),
  event: (slug: string) => safe(() => getEventBySlug(slug), undefined),
  restaurant: (slug: string) => safe(() => getRestaurantBySlug(slug), undefined),
};
