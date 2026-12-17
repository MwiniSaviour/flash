import type { Metadata } from "next";
import Link from "next/link";

import { BrandHeader } from "@/components/flash/BrandHeader";
import { FlashLogo } from "@/components/flash/FlashLogo";
import { SectionHeading } from "@/components/flash/ui";
import { EventMiniCard } from "@/components/events/EventCards";
import { FeaturedEventCard } from "@/components/events/FeaturedEventCard";
import { RestaurantRailCard } from "@/components/food/RestaurantCards";
import { HeroCarousel, type HeroSlide } from "@/components/home/HeroCarousel";
import { UpNextTile } from "@/components/home/UpNextTile";
import { RideBriefCard } from "@/components/ride/RideBriefCard";
import { JsonLd } from "@/components/seo/JsonLd";
import { clock, relativeDay } from "@/lib/flash/format";
import { filterByCity } from "@/lib/flash/location";
import { currentCity } from "@/lib/flash/location-server";
import type { ImageAsset } from "@/lib/flash/types";
import { SITE_DESCRIPTION, pageSeo } from "@/lib/seo";
import { publicReads } from "@/lib/flash/public-reads";
import { collectionNode, webPageNode } from "@/lib/structured-data";

export const metadata: Metadata = {
  ...pageSeo({
    title: "ScalDive — Event Tickets, Food Delivery, Rides & Parcels in Wa, Ghana",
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
  const [user, trendingEvents, restaurants, quote, upcoming] = await Promise.all([
    publicReads.currentUser(),
    publicReads.trendingEvents(3),
    publicReads.restaurants(),
    publicReads.rideQuote(),
    publicReads.upcomingEvents(),
  ]);

  const inCity = <T,>(items: T[], placeOf: (item: T) => string | null) =>
    filterByCity(items, city, placeOf);
  const cityEvents = inCity(upcoming, (event) => event.city ?? event.neighbourhood);
  const cityTrendingEvents = inCity(trendingEvents, (event) => event.city ?? event.neighbourhood);
  const cityRestaurants = inCity(restaurants, (restaurant) => restaurant.neighbourhood);
  const cityTrendingFood = inCity(await publicReads.trendingRestaurants(2), (restaurant) => restaurant.neighbourhood);
  const featured = cityEvents.find((event) => event.featured) ?? cityEvents[0];
  const moreEvents = cityEvents.filter((event) => event.id !== featured?.id).slice(0, 4);

  // Five slides: three trending shows and two trending kitchens.
  const slides: HeroSlide[] = [
    ...cityTrendingEvents.slice(0, 3).map((event) => ({
      id: event.id,
      kind: "event" as const,
      badge: "Trending event",
      title: event.title,
      meta: `${event.neighbourhood} · ${relativeDay(event.date)}, ${clock(event.startTime)}`,
      price: `from GHC${event.priceFrom}`,
      image: event.image,
      href: `/events/${event.slug}`,
    })),
    ...cityTrendingFood.map((restaurant) => ({
      id: restaurant.id,
      kind: "food" as const,
      badge: "Trending food",
      title: restaurant.name,
      meta: `${restaurant.neighbourhood} · ${restaurant.etaMinutes} min delivery`,
      price: `delivery GHC${restaurant.deliveryFee}`,
      image: restaurant.image,
      href: `/food/${restaurant.slug}`,
    })),
  ];

  const nextShow = cityEvents[0];
  const topKitchen = cityRestaurants[0];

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
      artwork: {
        src: "/assets/images/ride-bike-sunset.jpg",
        alt: "A motorcyclist riding at sunset on an open road",
      },
      title: "Taxi to Labadi",
      meta: "12 min away",
      sub: "Oxford Street → Labadi",
      booking: { kind: "ride" as const, dropoff: "Labadi Beach, Accra" },
    },
    {
      href: topKitchen ? `/food/${topKitchen.slug}` : "/food",
      artwork: topKitchen?.image ?? {
        src: "/assets/images/dish-fried-rice.jpg",
        alt: "Fried rice with chicken, sweetcorn and spring onion on a square plate",
      },
      title: topKitchen?.name ?? "Nothing nearby",
      meta: topKitchen ? `${topKitchen.etaMinutes} min delivery` : "Browse food",
      sub: topKitchen ? `${topKitchen.cuisine} · ${topKitchen.neighbourhood}` : "Find a kitchen",
    },
    {
      href: "/bookings",
      artwork: {
        src: "/assets/images/event-concert-crowd.jpg",
        alt: "A festival crowd with raised arms lit by orange stage lights",
      },
      title: "Your tickets",
      meta: "4 upcoming",
      sub: "Next: Sunset Live Sessions",
    },
  ];

  return (
    <div className="pb-5">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            webPageNode({
              name: "ScalDive — tickets, food, rides and parcels in Wa, Ghana",
              description: SITE_DESCRIPTION,
              path: "/",
            }),
            collectionNode({
              name: "ScalDive services in Wa",
              description: "Event tickets, food delivery, rides and parcel delivery in Wa, Ghana.",
              path: "/",
              items: [
                { name: "Event tickets in Wa", path: "/event-tickets-wa" },
                { name: "Food delivery in Wa", path: "/food-delivery-wa" },
                { name: "Rides in Wa", path: "/ride-hailing-wa" },
                { name: "Parcel delivery in Wa", path: "/parcel-delivery-wa" },
              ],
            }),
          ],
        }}
      />
      <h1 className="sr-only">
        ScalDive — event tickets, food delivery, rides and parcels in Wa, Ghana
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

      <HeroCarousel slides={slides} />

      <section className="mt-5">
        <SectionHeading title="Up Next" action="See all" actionHref="/search" className="px-5" />
        <div className="rail-grid no-scrollbar mt-3 gap-3 px-5">
          {nextTiles.map((tile) => (
            <UpNextTile key={tile.title} {...tile} />
          ))}
        </div>
      </section>

      <section className="mt-6">
        <SectionHeading title="Upcoming Events" action="See all" actionHref="/events" className="px-5" />
        <div className="mt-3 px-5">
          {featured ? <FeaturedEventCard event={featured} variant="wide" priority /> : null}
        </div>
        <div className="rail-grid no-scrollbar mt-4 gap-3 px-5">
          {moreEvents.map((event) => (
            <EventMiniCard key={event.id} event={event} />
          ))}
        </div>
      </section>

      <section className="mt-6">
        <SectionHeading title="Trending Now" action="Order food" actionHref="/food" className="px-5" />
        <div className="rail-grid no-scrollbar mt-3 gap-3 px-5">
          {cityRestaurants.slice(0, 4).map((restaurant) => (
            <RestaurantRailCard key={restaurant.id} restaurant={restaurant} />
          ))}
        </div>
      </section>

      <section className="mt-6">
        <RideBriefCard quote={quote} />
      </section>

      <section className="mt-8 px-5 pb-4">
        <h2 className="text-[18px] font-bold leading-tight tracking-[-0.02em] text-ink">
          Tickets, food, rides and parcels in Wa, Ghana
        </h2>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">
          ScalDive is built in Wa and Wa leads the roadmap. Use one account for event tickets,
          food delivery, rides and parcel delivery — Wa first, with Accra listings live today.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {[
            { href: "/event-tickets-wa", label: "Event tickets in Wa" },
            { href: "/food-delivery-wa", label: "Food delivery in Wa" },
            { href: "/ride-hailing-wa", label: "Rides in Wa" },
            { href: "/parcel-delivery-wa", label: "Parcel delivery in Wa" },
            { href: "/wa", label: "ScalDive in Wa" },
          ].map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-3.5 text-[12px] font-semibold text-brand-ink"
            >
              {link.label}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
