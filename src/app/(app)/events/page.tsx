import type { Metadata } from "next";
import Link from "next/link";

import { EventsBrowser } from "@/components/events/EventsBrowser";
import { JsonLd } from "@/components/seo/JsonLd";
import { currentCity } from "@/lib/flash/location-server";
import { filterByCity } from "@/lib/flash/location";
import { publicReads } from "@/lib/flash/public-reads";
import { pageSeo } from "@/lib/seo";
import { breadcrumbNode, collectionNode } from "@/lib/structured-data";

export const metadata: Metadata = pageSeo({
  title: "Event Tickets in Wa & Accra — Concerts, Shows & Things to Do",
  description:
    "Find event tickets in Wa and Accra with ScalDive. Browse concerts, comedy, festivals and community events, compare ticket tiers and keep your pass in the app.",
  path: "/events",
  keywords: [
    "event tickets Wa",
    "event tickets Accra",
    "concerts Wa",
    "concerts Accra",
    "things to do in Wa",
    "things to do in Accra",
    "buy tickets Ghana",
    "events Ghana",
  ],
});

export default async function EventsPage() {
  const city = await currentCity();
  const events = filterByCity(
    await publicReads.upcomingEvents(),
    city,
    (event) => event.city ?? event.neighbourhood,
  );

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            collectionNode({
              name: "Event tickets in Wa and Accra",
              description:
                "Upcoming events, concerts, festivals and things to do in Wa and Accra on ScalDive.",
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
      <section className="mx-auto max-w-[680px] px-5 pb-8 pt-2">
        <h2 className="text-[18px] font-bold leading-tight tracking-[-0.02em] text-ink">
          Event tickets in Wa and Accra
        </h2>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">
          ScalDive is built in Wa and Wa leads the roadmap. Browse what is on, open an event to
          see the venue, date, start time and ticket tiers, and keep the pass in My Tickets with a
          scannable code for the gate.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href="/event-tickets-wa"
            className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-3.5 text-[12px] font-semibold text-brand-ink"
          >
            Event tickets in Wa
          </Link>
          <Link
            href="/things-to-do-in-wa"
            className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-3.5 text-[12px] font-semibold text-brand-ink"
          >
            Things to do in Wa
          </Link>
          <Link
            href="/accra"
            className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-3.5 text-[12px] font-semibold text-brand-ink"
          >
            Events in Accra
          </Link>
        </div>
      </section>
    </>
  );
}
