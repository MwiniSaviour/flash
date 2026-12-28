import Link from "next/link";

import { SectionHeading } from "@/components/flash/ui";
import { selectEventsForCity, selectRestaurantsForCity } from "@/lib/flash/discovery";
import { cedis, clock, relativeDay } from "@/lib/flash/format";
import { kitchenCity, kitchenDistanceLabel, kitchenEtaLabel } from "@/lib/flash/kitchen-display";
import { currentCity } from "@/lib/flash/location-server";
import { publicReads } from "@/lib/flash/public-reads";
import { deliverySrcSet, deliveryUrl } from "@/lib/media/url";

/**
 * The desktop right rail.
 *
 * The social-app idiom's third column: what is happening now, what is on its
 * way to you and what is trending near you. It answers "is anything going on?"
 * without the reader leaving the page they are on.
 */
export async function RightRail() {
  const city = await currentCity();
  const [upcoming, past, restaurants, order] = await Promise.all([
    publicReads.upcomingEvents(),
    publicReads.pastEvents(),
    publicReads.restaurants(),
    publicReads.activeOrder(),
  ]);
  const eventSelection = selectEventsForCity(upcoming, past, city, {
    limit: 2,
    preferTrending: true,
  });
  const restaurantSelection = selectRestaurantsForCity(restaurants, city, { limit: 3 });
  const events = eventSelection.events;
  const nearbyRestaurants = restaurantSelection.restaurants;
  const eventsHeading =
    eventSelection.scope === "past"
      ? "Recently happened"
      : eventSelection.scope === "nearest"
        ? "Nearby events"
        : "Happening soon";
  const restaurantHeading =
    restaurantSelection.scope === "nearest" ? "Nearby kitchens" : "Trending near you";

  return (
    <aside className="no-print hidden w-[320px] shrink-0 flex-col gap-6 pb-10 lg:flex">
      <section>
        <SectionHeading title={eventsHeading} actionHref="/events" action="All events" />
        {events.length > 0 ? (
          <ul className="mt-3 space-y-2.5">
            {events.map((event) => (
              <li key={event.id}>
                <Link
                  href={`/events/${event.slug}`}
                  className="flex items-start gap-3 rounded-[14px] border border-line/80 bg-surface p-2 transition hover:border-line-strong"
                >
                  <span className="relative block h-[62px] w-[62px] shrink-0 overflow-hidden rounded-[10px] bg-media">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={deliveryUrl(event.image.src, 480)}
                      srcSet={deliverySrcSet(event.image.src)}
                      sizes="72px"
                      alt={event.image.alt}
                      className="h-full w-full object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-semibold leading-tight text-ink">
                      {event.title}
                    </span>
                    <span className="mt-1 block text-[12px] text-muted">
                      {relativeDay(event.date)} · {clock(event.startTime)}
                    </span>
                    <span className="mt-1 block text-[12px] font-semibold text-brand-ink">
                      from {cedis(event.priceFrom)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 rounded-[14px] border border-dashed border-line-strong/70 bg-surface/60 px-3 py-4 text-[12.5px] text-muted">
            No events listed yet.
          </p>
        )}
      </section>

      {order ? (
        <section>
          <SectionHeading title="On its way to you" />
          <Link
            href="/bookings"
            className="mt-3 block rounded-[14px] border border-line/80 bg-surface p-3.5 transition hover:border-line-strong"
          >
            <div className="flex items-center gap-2">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-brand" />
              </span>
              <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-brand-ink">
                {order.status}
              </span>
            </div>
            <p className="mt-2 text-[14px] font-semibold text-ink">
              {order.rider.name} is riding to you
            </p>
            <p className="mt-1 text-[12.5px] text-muted">
              {order.lines.length} items · {order.address}
            </p>
            <p className="mt-2 text-[13px] font-bold text-ink">Arriving in {order.etaMinutes} min</p>
          </Link>
        </section>
      ) : null}

      <section>
        <SectionHeading title={restaurantHeading} actionHref="/food" action="Order food" />
        {nearbyRestaurants.length > 0 ? (
          <ul className="mt-3 space-y-2.5">
            {nearbyRestaurants.map((restaurant) => (
              <li key={restaurant.id}>
                <Link
                  href={`/food/${restaurant.slug}`}
                  className="flex items-center gap-3 rounded-[14px] border border-line/80 bg-surface p-2 transition hover:border-line-strong"
                >
                  <span className="relative block h-[46px] w-[46px] shrink-0 overflow-hidden rounded-[10px] bg-media">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={deliveryUrl(restaurant.image.src, 480)}
                      srcSet={deliverySrcSet(restaurant.image.src)}
                      sizes="72px"
                      alt={restaurant.image.alt}
                      className="h-full w-full object-cover"
                      loading="lazy"
                      decoding="async"
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-semibold text-ink">
                      {restaurant.name}
                    </span>
                    <span className="mt-0.5 block truncate text-[12px] text-muted">
                      {restaurant.cuisine} · {kitchenEtaLabel(restaurant)}
                    </span>
                  </span>
                  <span className="shrink-0 text-[12px] font-semibold text-muted">
                    {kitchenDistanceLabel(restaurant) ?? kitchenCity(restaurant)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 rounded-[14px] border border-dashed border-line-strong/70 bg-surface/60 px-3 py-4 text-[12.5px] text-muted">
            No kitchens listed yet.
          </p>
        )}
      </section>
    </aside>
  );
}
