import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { RestaurantDetail } from "@/components/food/RestaurantDetail";
import { JsonLd } from "@/components/seo/JsonLd";
import { publicReads } from "@/lib/flash/public-reads";
import { pageSeo } from "@/lib/seo";
import { breadcrumbNode, restaurantNode } from "@/lib/structured-data";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const restaurant = await publicReads.restaurant(slug);
  const city = restaurant?.city || "Ghana";
  const place = restaurant
    ? [restaurant.neighbourhood, restaurant.city].filter(Boolean).join(", ") || city
    : "";

  return pageSeo({
    title: restaurant
      ? `${restaurant.name} — ${restaurant.cuisine} in ${place}`
      : "Kitchen",
    description: restaurant
      ? `${restaurant.tagline} Order ${restaurant.cuisine} from ${restaurant.name} in ${place} on ScalDive.`
      : "Order food on ScalDive.",
    path: `/food/${slug}`,
    image: restaurant?.image.src,
    imageAlt: restaurant?.image.alt,
    keywords: restaurant
      ? [
          restaurant.name,
          `${restaurant.name} menu`,
          `${restaurant.cuisine} ${city}`,
          `${restaurant.cuisine} ${restaurant.neighbourhood}`,
          `food delivery ${city}`,
          `food delivery ${restaurant.neighbourhood}`,
          "food delivery Ghana",
          "ScalDive",
        ]
      : undefined,
  });
}

export default async function RestaurantPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const restaurant = await publicReads.restaurant(slug);

  if (!restaurant) notFound();

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            restaurantNode(restaurant),
            breadcrumbNode([
              { name: "ScalDive", path: "/" },
              { name: "Food", path: "/food" },
              { name: restaurant.name, path: `/food/${restaurant.slug}` },
            ]),
          ],
        }}
      />
      <RestaurantDetail restaurant={restaurant} />
    </>
  );
}
