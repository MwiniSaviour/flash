import type { Metadata } from "next";

import { SearchScreen } from "@/components/search/SearchScreen";
import { selectEventsForCity, selectRestaurantsForCity } from "@/lib/flash/discovery";
import { todayIso } from "@/lib/flash/format";
import { currentCity } from "@/lib/flash/location-server";
import { listEvents, listRestaurants } from "@/lib/flash/repository";
import { noIndex } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Search",
  robots: noIndex,
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const [{ q }, events, restaurants] = await Promise.all([
    searchParams,
    listEvents(),
    listRestaurants(),
  ]);

  // An explicit query searches the whole country. With no query the screen
  // obeys the customer's area like the other storefronts.
  const query = q?.trim();
  const city = query ? null : await currentCity();
  const today = todayIso();
  const upcoming = events.filter((event) => (event.endDate ?? event.date) >= today);
  const past = events.filter((event) => (event.endDate ?? event.date) < today);
  const nearbyEvents = query ? events : selectEventsForCity(upcoming, past, city).events;
  const nearbyRestaurants = query
    ? restaurants
    : selectRestaurantsForCity(restaurants, city).restaurants;

  return (
    <SearchScreen
      events={nearbyEvents}
      restaurants={nearbyRestaurants}
      initialQuery={q ?? ""}
    />
  );
}
