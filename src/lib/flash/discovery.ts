import { matchesCity } from "./location";
import type { Event, Restaurant } from "./types";

export type SelectionScope = "city" | "nearest" | "past" | "all" | "empty";

export interface EventSelection {
  events: Event[];
  scope: SelectionScope;
}

export interface RestaurantSelection {
  restaurants: Restaurant[];
  scope: SelectionScope;
}

export interface SelectEventsOptions {
  limit?: number;
  preferTrending?: boolean;
}

export interface SelectRestaurantsOptions {
  limit?: number;
}

function take<T>(items: T[], limit: number | undefined): T[] {
  if (limit === undefined) return items;
  return items.slice(0, Math.max(0, limit));
}

function eventPlace(event: Event): string {
  return event.city || event.neighbourhood;
}

function restaurantPlace(restaurant: Restaurant): string {
  return restaurant.city || restaurant.neighbourhood;
}

function byDateAsc(a: Event, b: Event): number {
  return a.date.localeCompare(b.date);
}

function byDateDesc(a: Event, b: Event): number {
  return b.date.localeCompare(a.date);
}

function byTrendingThenDate(ascending: boolean) {
  return (a: Event, b: Event): number => {
    const trending = Number(b.trending) - Number(a.trending);
    if (trending !== 0) return trending;
    return ascending ? byDateAsc(a, b) : byDateDesc(a, b);
  };
}

function byNearest(a: Event, b: Event): number {
  return a.distanceKm - b.distanceKm || byDateAsc(a, b);
}

function byPopularity(a: Restaurant, b: Restaurant): number {
  return (
    b.ratingCount * b.rating - a.ratingCount * a.rating ||
    b.rating - a.rating ||
    a.distanceKm - b.distanceKm
  );
}

function byNearestRestaurant(a: Restaurant, b: Restaurant): number {
  return a.distanceKm - b.distanceKm || byPopularity(a, b);
}

/**
 * Picks what the events storefront should show for a customer's city.
 *
 * Upcoming events in the city win; otherwise the nearest upcoming events are
 * used. Past events are a last resort only when no upcoming event exists.
 */
export function selectEventsForCity(
  upcoming: Event[],
  past: Event[],
  city: string | null,
  options: SelectEventsOptions = {},
): EventSelection {
  const { limit, preferTrending = false } = options;
  const sortUpcoming = preferTrending ? byTrendingThenDate(true) : byDateAsc;
  const sortPast = preferTrending ? byTrendingThenDate(false) : byDateDesc;

  if (city) {
    const localUpcoming = upcoming
      .filter((event) => matchesCity(city, eventPlace(event)))
      .sort(sortUpcoming);
    if (localUpcoming.length > 0) {
      return { events: take(localUpcoming, limit), scope: "city" };
    }

    if (upcoming.length > 0) {
      return { events: take([...upcoming].sort(byNearest), limit), scope: "nearest" };
    }

    const localPast = past
      .filter((event) => matchesCity(city, eventPlace(event)))
      .sort(sortPast);
    if (localPast.length > 0) {
      return { events: take(localPast, limit), scope: "past" };
    }

    if (past.length > 0) {
      return { events: take([...past].sort(sortPast), limit), scope: "past" };
    }

    return { events: [], scope: "empty" };
  }

  if (upcoming.length > 0) {
    return { events: take([...upcoming].sort(sortUpcoming), limit), scope: "all" };
  }

  if (past.length > 0) {
    return { events: take([...past].sort(sortPast), limit), scope: "past" };
  }

  return { events: [], scope: "empty" };
}

/**
 * Picks what the food storefront should show for a customer's city.
 *
 * Kitchens in the city win; otherwise the nearest kitchens are shown, even
 * when they are in another city.
 */
export function selectRestaurantsForCity(
  restaurants: Restaurant[],
  city: string | null,
  options: SelectRestaurantsOptions = {},
): RestaurantSelection {
  const { limit } = options;

  if (restaurants.length === 0) {
    return { restaurants: [], scope: "empty" };
  }

  if (city) {
    const local = restaurants
      .filter((restaurant) => matchesCity(city, restaurantPlace(restaurant)))
      .sort(byPopularity);
    if (local.length > 0) {
      return { restaurants: take(local, limit), scope: "city" };
    }

    return {
      restaurants: take([...restaurants].sort(byNearestRestaurant), limit),
      scope: "nearest",
    };
  }

  return {
    restaurants: take([...restaurants].sort(byPopularity), limit),
    scope: "all",
  };
}
