import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { DishOrder } from "@/components/food/DishOrder";
import { JsonLd } from "@/components/seo/JsonLd";
import { publicReads } from "@/lib/flash/public-reads";
import { noIndex, pageSeo } from "@/lib/seo";
import { breadcrumbNode, menuItemNode } from "@/lib/structured-data";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; itemId: string }>;
}): Promise<Metadata> {
  const { slug, itemId } = await params;
  const restaurant = await publicReads.restaurant(slug);
  const item = restaurant?.menu.find((entry) => entry.id === itemId);

  if (!restaurant || !item) {
    return { title: "Dish", robots: noIndex };
  }

  const city = restaurant.city || "Ghana";
  const place =
    [restaurant.neighbourhood, restaurant.city].filter(Boolean).join(", ") || city;

  return pageSeo({
    title: `${item.name} — ${restaurant.name} in ${city}`,
    description: `${item.description ? `${item.description} ` : ""}Order ${item.name} from ${restaurant.name} in ${place} on ScalDive.`,
    path: `/food/${restaurant.slug}/dish/${item.id}`,
    image: item.image.src,
    imageAlt: item.image.alt,
    keywords: [
      item.name,
      `${item.name} ${restaurant.name}`,
      `${item.name} ${city}`,
      `${restaurant.name} menu`,
      `${restaurant.cuisine} ${city}`,
      `food delivery ${city}`,
      "ScalDive",
    ],
  });
}

/**
 * Ordering a dish.
 *
 * The kitchen's dish, its portions and what can be added to it. The route is
 * nested under the kitchen so the back button always returns to the menu the
 * dish came from.
 */
export default async function DishPage({
  params,
}: {
  params: Promise<{ slug: string; itemId: string }>;
}) {
  const { slug, itemId } = await params;
  const restaurant = await publicReads.restaurant(slug);
  const item = restaurant?.menu.find((entry) => entry.id === itemId);

  if (!restaurant || !item) notFound();

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            menuItemNode(restaurant, item),
            breadcrumbNode([
              { name: "ScalDive", path: "/" },
              { name: "Food", path: "/food" },
              { name: restaurant.name, path: `/food/${restaurant.slug}` },
              {
                name: item.name,
                path: `/food/${restaurant.slug}/dish/${item.id}`,
              },
            ]),
          ],
        }}
      />
      <DishOrder restaurant={restaurant} item={item} />
    </>
  );
}
