import type { Metadata } from "next";

import { EventsBrowser } from "@/components/events/EventsBrowser";
import { JsonLd } from "@/components/seo/JsonLd";
import { currentCity } from "@/lib/flash/location-server";
import { filterByCity } from "@/lib/flash/location";
import { publicReads } from "@/lib/flash/public-reads";
import { pageSeo } from "@/lib/seo";
import { breadcrumbNode, collectionNode } from "@/lib/structured-data";

export const metadata: Metadata = pageSeo({
  title: "Event Tickets in Ghana — Concerts, Shows & Things to Do",
  description:
    "Find event tickets in Ghana with ScalDive. Browse concerts, comedy, festivals and community events, compare ticket tiers and keep your pass in the app.",
  path: "/events",
  keywords: [
    "event tickets Ghana",
    "concerts Ghana",
    "things to do Ghana",
    "buy tickets Ghana",
    "events Accra",
    "events Wa",
  ],
});

export default async function EventsPage() {
  const city = await currentCity();
  const events = filterByCity(
    await publicReads.upcomingEvents(),
    city,
    (event) => event.city || event.neighbourhood,
  );

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            collectionNode({
              name: "Event tickets across Ghana",
              description:
                "Upcoming events, concerts, festivals and things to do across Ghana on ScalDive.",
              path: "/events",
              items: events.map((event) => ({
                name: event.title,
                path: `/events/${event.slug}`,
              })),
            }),
            breadcrumbNode([
              { name: "ScalDive", path: "/" },
              { name: "Events", path: "/events" },
            ]),
          ],
        }}
      />
      <EventsBrowser events={events} city={city} />
    </>
  );
}
