import type { Metadata } from "next";

import { FoodBrowser } from "@/components/food/FoodBrowser";
import { JsonLd } from "@/components/seo/JsonLd";
import { selectRestaurantsForCity } from "@/lib/flash/discovery";
import { currentCity } from "@/lib/flash/location-server";
import { publicReads } from "@/lib/flash/public-reads";
import { pageSeo } from "@/lib/seo";
import { breadcrumbNode, collectionNode } from "@/lib/structured-data";

export const metadata: Metadata = pageSeo({
  title: "Food Delivery in Ghana — Order From Local Kitchens",
  description:
    "Order food online in Ghana with ScalDive. Browse local kitchens and menus, see the delivery fee before you confirm, and track your order to the door.",
  path: "/food",
  keywords: [
    "food delivery Ghana",
    "order food online Ghana",
    "restaurants Ghana",
    "local kitchens Ghana",
    "takeaway Ghana",
    "food delivery Accra",
    "food delivery Wa",
  ],
});

export default async function FoodPage() {
  const city = await currentCity();
  const selection = selectRestaurantsForCity(await publicReads.restaurants(), city);
  const { restaurants, scope } = selection;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            collectionNode({
              name: "Food delivery across Ghana",
              description:
                "Local kitchens and menus for food delivery across Ghana on ScalDive.",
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
      <FoodBrowser restaurants={restaurants} city={city} scope={scope} />
    </>
  );
}
