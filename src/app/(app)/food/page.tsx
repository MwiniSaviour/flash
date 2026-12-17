import type { Metadata } from "next";
import Link from "next/link";

import { FoodBrowser } from "@/components/food/FoodBrowser";
import { JsonLd } from "@/components/seo/JsonLd";
import { currentCity } from "@/lib/flash/location-server";
import { filterByCity } from "@/lib/flash/location";
import { publicReads } from "@/lib/flash/public-reads";
import { pageSeo } from "@/lib/seo";
import { breadcrumbNode, collectionNode } from "@/lib/structured-data";

export const metadata: Metadata = pageSeo({
  title: "Food Delivery in Wa & Accra — Order From Local Kitchens",
  description:
    "Order food online in Wa and Accra with ScalDive. Browse local kitchens and menus, see the delivery fee before you confirm, and track your order to the door.",
  path: "/food",
  keywords: [
    "food delivery Wa",
    "food delivery Accra",
    "order food online Wa",
    "order food online Accra",
    "restaurants Wa",
    "restaurants Accra",
    "local kitchens Ghana",
    "takeaway Wa",
  ],
});

export default async function FoodPage() {
  const city = await currentCity();
  const restaurants = filterByCity(
    await publicReads.restaurants(),
    city,
    (restaurant) => restaurant.neighbourhood,
  );

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            collectionNode({
              name: "Food delivery in Wa and Accra",
              description:
                "Local kitchens and menus for food delivery in Wa and Accra on ScalDive.",
              path: "/food",
              items: restaurants.map((restaurant) => ({
                name: restaurant.name,
                path: `/food/${restaurant.slug}`,
              })),
            }),
            breadcrumbNode([
              { name: "ScalDive", path: "/" },
              { name: "Food", path: "/food" },
            ]),
          ],
        }}
      />
      <FoodBrowser restaurants={restaurants} city={city} />
      <section className="mx-auto max-w-[680px] px-5 pb-8 pt-2">
        <h2 className="text-[18px] font-bold leading-tight tracking-[-0.02em] text-ink">
          Food delivery in Wa and Accra
        </h2>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">
          ScalDive is built in Wa and Wa leads the roadmap. Open a kitchen to see its cuisine,
          neighbourhood, delivery fee, estimated time and full menu. Prices are in Ghana cedis
          and the total is shown before you confirm.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href="/food-delivery-wa"
            className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-3.5 text-[12px] font-semibold text-brand-ink"
          >
            Food delivery in Wa
          </Link>
          <Link
            href="/accra"
            className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-3.5 text-[12px] font-semibold text-brand-ink"
          >
            Food delivery in Accra
          </Link>
          <Link
            href="/for-business"
            className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-3.5 text-[12px] font-semibold text-brand-ink"
          >
            List your kitchen
          </Link>
        </div>
      </section>
    </>
  );
}
