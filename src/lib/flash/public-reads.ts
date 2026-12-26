import "server-only";

import { cache } from "react";

import {
  getActiveOrder,
  getCurrentUser,
  getEventBySlug,
  getFrequentRideDestinations,
  getPastEvents,
  getSavedPlaces,
  getRestaurantBySlug,
  getRideQuote,
  getTrendingEvents,
  getUpcomingEvents,
  listActivePromoBanners,
  listDeliveries,
  listEvents,
  listPastDeliveries,
  listRestaurants,
  listTickets,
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

const readEvents = cache(() => safe(() => listEvents(), []));
const readUpcoming = cache(() => safe(() => getUpcomingEvents(), []));
const readPast = cache(() => safe(() => getPastEvents(), []));
const readTrendingEvents = cache(() => safe(() => getTrendingEvents(100), []));
const readRestaurants = cache(() => safe(() => listRestaurants(), []));
const readPromoBanners = cache(() => safe(() => listActivePromoBanners(), []));
const readQuote = cache(() => safe(() => getRideQuote(), demoRideQuote));
const readTickets = cache(() => safe(() => listTickets(), []));
const readUser = cache(() => safe(() => getCurrentUser(), null));
const readSavedPlaces = cache(() => safe(() => getSavedPlaces(), []));
const readRideSuggestions = cache(() => safe(() => getFrequentRideDestinations(), []));
const readDeliveries = cache(() => safe(() => listDeliveries(), []));
const readPastDeliveries = cache(() => safe(() => listPastDeliveries(), []));
const readActiveOrder = cache(() => safe(() => getActiveOrder(), undefined));
const readEvent = cache((slug: string) => safe(() => getEventBySlug(slug), undefined));
const readRestaurant = cache((slug: string) =>
  safe(() => getRestaurantBySlug(slug), undefined),
);

/**
 * Every read is request-scoped through React's cache: the layout, the page and
 * the rails render in one request and should share one query per catalogue
 * instead of hitting Postgres three times for the same trending rows.
 */
export const publicReads = {
  events: readEvents,
  upcomingEvents: readUpcoming,
  pastEvents: readPast,
  trendingEvents: async (limit: number) => (await readTrendingEvents()).slice(0, limit),
  restaurants: readRestaurants,
  promoBanners: readPromoBanners,
  trendingRestaurants: async (limit: number) => {
    const restaurants = await readRestaurants();
    return [...restaurants]
      .sort((a, b) => b.ratingCount * b.rating - a.ratingCount * a.rating)
      .slice(0, limit);
  },
  rideQuote: readQuote,
  tickets: readTickets,
  currentUser: readUser,
  savedPlaces: readSavedPlaces,
  rideSuggestions: readRideSuggestions,
  deliveries: readDeliveries,
  pastDeliveries: readPastDeliveries,
  activeOrder: readActiveOrder,
  event: readEvent,
  restaurant: readRestaurant,
};
