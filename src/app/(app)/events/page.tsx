import type { Metadata } from "next";

import { pageSeo } from "@/lib/seo";

import { EventsBrowser } from "@/components/events/EventsBrowser";
import { currentCity } from "@/lib/flash/location-server";
import { filterByCity } from "@/lib/flash/location";
import { publicReads } from "@/lib/flash/public-reads";

export const metadata: Metadata = {
  ...pageSeo({
    title: "Events",
    description: "Concerts, comedy, festivals and food nights in your city.",
    path: "/events",
  }),
};

export default async function EventsPage() {
  const city = await currentCity();
  const events = filterByCity(
    await publicReads.upcomingEvents(),
    city,
    (event) => event.city ?? event.neighbourhood,
  );

  return <EventsBrowser events={events} city={city} />;
}
