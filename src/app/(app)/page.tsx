import type { Metadata } from "next";
import Link from "next/link";

import { BrandHeader } from "@/components/flash/BrandHeader";
import { FlashLogo } from "@/components/flash/FlashLogo";
import { EmptyState, SectionHeading } from "@/components/flash/ui";
import { EventMiniCard } from "@/components/events/EventCards";
import { FeaturedEventCard } from "@/components/events/FeaturedEventCard";
import { RestaurantRailCard } from "@/components/food/RestaurantCards";
import { HeroCarousel, type HeroSlide } from "@/components/home/HeroCarousel";
import { UpNextTile } from "@/components/home/UpNextTile";
import { RideBriefCard } from "@/components/ride/RideBriefCard";
import { JsonLd } from "@/components/seo/JsonLd";
import { selectEventsForCity, selectRestaurantsForCity } from "@/lib/flash/discovery";
import { cedis, clock, relativeDay } from "@/lib/flash/format";
import {
  kitchenDeliverySummary,
  kitchenEtaDeliveryLabel,
  kitchenNeighbourhood,
} from "@/lib/flash/kitchen-display";
import { currentCity } from "@/lib/flash/location-server";
import { rideClassImage } from "@/lib/flash/ride-class-images";
import type { ImageAsset } from "@/lib/flash/types";
import { SITE_DESCRIPTION, pageSeo } from "@/lib/seo";
import { publicReads } from "@/lib/flash/public-reads";
import { collectionNode, webPageNode } from "@/lib/structured-data";

export const metadata: Metadata = {
  ...pageSeo({
    title: "ScalDive — Event Tickets, Food Delivery, Rides & Parcels in Ghana",
    absoluteTitle: true,
    description: SITE_DESCRIPTION,
    path: "/",
  }),
};

/**
 * Home — the blend.
 *
 * The reference app opens on a live broadcast, then what is on next, then the
 * next event and then what is trending. ScalDive keeps that composition and
 * fills it with the three services it sells: a slideshow of what is trending
 * tonight, the next thing in each service, the next events, what is trending
 * to eat and a ride brief.
 */
export default async function HomePage() {
  const city = await currentCity();
  const [user, upcoming, past, restaurants, quote, tickets] = await Promise.all([
    publicReads.currentUser(),
    publicReads.upcomingEvents(),
    publicReads.pastEvents(),
    publicReads.restaurants(),
    publicReads.rideQuote(),
    publicReads.tickets(),
  ]);

  const eventSelection = selectEventsForCity(upcoming, past, city);
  const heroEventSelection = selectEventsForCity(upcoming, past, city, {
    limit: 3,
    preferTrending: true,
  });
  const restaurantSelection = selectRestaurantsForCity(restaurants, city);

  const cityEvents = eventSelection.events;
  const cityTrendingEvents = heroEventSelection.events;
  const cityRestaurants = restaurantSelection.restaurants;
  const cityTrendingFood = cityRestaurants.slice(0, 2);
  const featured = cityEvents.find((event) => event.featured) ?? cityEvents[0];
  const moreEvents = cityEvents.filter((event) => event.id !== featured?.id).slice(0, 4);

  const eventBadge = (event: (typeof cityTrendingEvents)[number]) => {
    if (heroEventSelection.scope === "past") return "Past event";
    if (event.trending) return "Trending event";
    if (heroEventSelection.scope === "nearest") return "Nearest upcoming";
    return "Upcoming event";
  };

  // Five slides: three upcoming/trending shows and two kitchens.
  const slides: HeroSlide[] = [
    ...cityTrendingEvents.map((event) => ({
      id: event.id,
      kind: "event" as const,
      badge: eventBadge(event),
      title: event.title,
      meta: `${event.neighbourhood} · ${relativeDay(event.date)}, ${clock(event.startTime)}`,
      price: `from GHC${event.priceFrom}`,
      image: event.image,
      href: `/events/${event.slug}`,
    })),
    ...cityTrendingFood.map((restaurant) => ({
      id: restaurant.id,
      kind: "food" as const,
      badge: restaurantSelection.scope === "nearest" ? "Nearby kitchen" : "Trending food",
      title: restaurant.name,
      meta: `${kitchenNeighbourhood(restaurant)} · ${kitchenEtaDeliveryLabel(restaurant)}`,
      price: kitchenDeliverySummary(restaurant),
      image: restaurant.image,
      href: `/food/${restaurant.slug}`,
    })),
  ];

  const heroLabel =
    eventSelection.scope === "past"
      ? "Recent events and kitchens"
      : eventSelection.scope === "nearest" && city
        ? `Upcoming near ${city} and kitchens`
        : city
          ? `Trending in ${city}`
          : "Trending in Ghana";

  const nextShow = cityEvents[0];
  const topKitchen = cityRestaurants[0];
  const rideClass = quote.classes[0];
  const upcomingTicketEventIds = new Set(upcoming.map((event) => event.id));
  const upcomingTickets = tickets.filter(
    (ticket) => ticket.status !== "used" && upcomingTicketEventIds.has(ticket.eventId),
  );
  const nextTicketEvent = upcoming.find((event) =>
    upcomingTickets.some((ticket) => ticket.eventId === event.id),
  );
  const ticketCount = upcomingTickets.reduce((total, ticket) => total + ticket.quantity, 0);

  const nextTiles: {
    href?: string;
    artwork: ImageAsset;
    title: string;
    meta: string;
    sub: string;
    booking?: { kind: "ride"; dropoff?: string };
  }[] = [
    {
      href: nextShow ? `/events/${nextShow.slug}` : "/events",
      artwork: nextShow?.image ?? {
        src: "/assets/images/event-sunset-live.jpg",
        alt: "A crowd with hands raised in front of a lit stage at sunset",
      },
      title: nextShow?.title ?? "Nothing on yet",
      meta: nextShow ? `${relativeDay(nextShow.date)} · ${clock(nextShow.startTime)}` : "Browse events",
      sub: nextShow ? `${nextShow.venue}, ${nextShow.neighbourhood}` : "Find something on",
    },
    {
      href: undefined,
      artwork: rideClass ? rideClassImage(rideClass.id) : rideClassImage(null),
      title: rideClass ? `Book a ${rideClass.name.toLowerCase()} near you` : "Book a ride near you",
      meta: rideClass
        ? `${rideClass.etaMinutes} min away · from ${cedis(rideClass.price)}`
        : "Choose a ride that fits",
      sub: "Pick-up and drop-off near you",
      booking: { kind: "ride" as const },
    },
    {
      href: topKitchen ? `/food/${topKitchen.slug}` : "/food",
      artwork: topKitchen?.image ?? {
        src: "/assets/images/dish-fried-rice.jpg",
        alt: "Fried rice with chicken, sweetcorn and spring onion on a square plate",
      },
      title: topKitchen?.name ?? "Nothing nearby",
      meta: topKitchen ? kitchenEtaDeliveryLabel(topKitchen) : "Browse food",
      sub: topKitchen ? `${topKitchen.cuisine} · ${kitchenNeighbourhood(topKitchen)}` : "Find a kitchen",
    },
    {
      href: tickets.length > 0 ? "/bookings" : "/events",
      artwork: nextTicketEvent?.image ?? {
        src: "/assets/images/event-concert-crowd.jpg",
        alt: "A festival crowd with raised arms lit by orange stage lights",
      },
      title: "Your tickets",
      meta:
        ticketCount > 0
          ? `${ticketCount} ${ticketCount === 1 ? "ticket" : "tickets"} upcoming`
          : "No upcoming tickets",
      sub: nextTicketEvent
        ? `Next: ${nextTicketEvent.title}`
        : tickets.length > 0
          ? "View your tickets"
          : "Find something on",
    },
  ];

  const eventsHeading =
    eventSelection.scope === "past"
      ? "Recent Events"
      : eventSelection.scope === "nearest"
        ? "Upcoming Nearby"
        : "Upcoming Events";
  const foodHeading =
    restaurantSelection.scope === "nearest" ? "Nearby Kitchens" : "Trending Now";

  return (
    <div className="pb-5">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            webPageNode({
              name: "ScalDive — tickets, food, rides and parcels in Ghana",
              description: SITE_DESCRIPTION,
              path: "/",
            }),
            collectionNode({
              name: "ScalDive services in Ghana",
              description: "Event tickets, food delivery, rides and parcel delivery across Ghana.",
              path: "/",
              items: [
                { name: "Event tickets", path: "/events" },
                { name: "Food delivery", path: "/food" },
                { name: "Rides", path: "/ride" },
                { name: "Parcel delivery", path: "/parcel" },
                { name: "ScalDive in Wa", path: "/wa" },
              ],
            }),
          ],
        }}
      />
      <h1 className="sr-only">
        ScalDive — event tickets, food delivery, rides and parcels in Ghana
      </h1>

      {user ? (
        <BrandHeader user={user} />
      ) : (
        <header className="flex items-center justify-between px-5 py-3.5 lg:hidden">
          <Link href="/" aria-label="ScalDive — home">
            <FlashLogo />
          </Link>
          <Link
            href="/sign-in"
            className="inline-flex h-9 items-center rounded-full bg-brand-soft px-3.5 text-[12.5px] font-bold text-brand-ink"
          >
            Sign in
          </Link>
        </header>
      )}

      {slides.length > 0 ? (
        <HeroCarousel slides={slides} ariaLabel={heroLabel} />
      ) : (
        <div className="px-5">
          <EmptyState message="Nothing is listed yet. Check back soon." />
        </div>
      )}

      <section className="mt-5">
        <SectionHeading title="Up Next" action="See all" actionHref="/search" className="px-5" />
        <div className="rail-grid no-scrollbar mt-3 gap-3 px-5">
          {nextTiles.map((tile, index) => (
            <UpNextTile key={`${tile.title}-${index}`} {...tile} />
          ))}
        </div>
      </section>

      <section className="mt-6">
        <SectionHeading title={eventsHeading} action="See all" actionHref="/events" className="px-5" />
        <div className="mt-3 px-5">
          {featured ? (
            <FeaturedEventCard event={featured} variant="wide" priority />
          ) : (
            <EmptyState message="No events listed yet." />
          )}
        </div>
        {moreEvents.length > 0 ? (
          <div className="rail-grid no-scrollbar mt-4 gap-3 px-5">
            {moreEvents.map((event) => (
              <EventMiniCard key={event.id} event={event} />
            ))}
          </div>
        ) : null}
      </section>

      <section className="mt-6">
        <SectionHeading title={foodHeading} action="Order food" actionHref="/food" className="px-5" />
        {cityRestaurants.length > 0 ? (
          <div className="rail-grid no-scrollbar mt-3 gap-3 px-5">
            {cityRestaurants.slice(0, 4).map((restaurant) => (
              <RestaurantRailCard key={restaurant.id} restaurant={restaurant} />
            ))}
          </div>
        ) : (
          <div className="mt-3 px-5">
            <EmptyState message="No kitchens listed yet." />
          </div>
        )}
      </section>

      <section className="mt-6">
        <RideBriefCard quote={quote} />
      </section>
    </div>
  );
}
