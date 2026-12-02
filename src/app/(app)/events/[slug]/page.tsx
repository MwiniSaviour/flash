import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { EventDetail } from "@/components/events/EventDetail";
import { getEventBySlug } from "@/lib/flash/repository";
import { pageSeo } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const event = await getEventBySlug(slug);

  return {
    ...pageSeo({
      title: event?.title ?? "Event",
      description: event?.description ?? "Tickets on ScalDive.",
      path: `/events/${slug}`,
      image: event?.image.src,
    }),
  };
}

export default async function EventPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const event = await getEventBySlug(slug);

  if (!event) notFound();

  return <EventDetail event={event} />;
}
