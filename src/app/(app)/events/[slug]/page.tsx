import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EventDetail } from "@/components/events/EventDetail";
import { JsonLd } from "@/components/seo/JsonLd";
import { publicReads } from "@/lib/flash/public-reads";
import { pageSeo } from "@/lib/seo";
import { breadcrumbNode, eventNode } from "@/lib/structured-data";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const event = await publicReads.event(slug);

  return pageSeo({
    title: event
      ? `${event.title} — ${event.venue}, ${event.city} Tickets`
      : "Event Tickets",
    description: event
      ? `${event.description} Get tickets for ${event.title} at ${event.venue}, ${event.neighbourhood}, ${event.city} on ScalDive.`
      : "Tickets on ScalDive.",
    path: `/events/${slug}`,
    image: event?.image.src,
    imageAlt: event?.image.alt,
    type: "article",
    keywords: event
      ? [
          event.title,
          `${event.title} tickets`,
          `${event.title} ${event.city}`,
          `${event.venue} events`,
          `${event.city} events`,
          "event tickets Ghana",
          "ScalDive",
        ]
      : undefined,
  });
}

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await publicReads.event(slug);

  if (!event) notFound();

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            eventNode(event),
            breadcrumbNode([
              { name: "ScalDive", path: "/" },
              { name: "Events", path: "/events" },
              { name: event.title, path: `/events/${event.slug}` },
            ]),
          ],
        }}
      />
      <EventDetail event={event} />
    </>
  );
}
