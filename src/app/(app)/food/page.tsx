import type { Metadata } from "next";

import { pageSeo } from "@/lib/seo";

import { FoodBrowser } from "@/components/food/FoodBrowser";
import { currentCity } from "@/lib/flash/location-server";
import { filterByCity } from "@/lib/flash/location";
import { publicReads } from "@/lib/flash/public-reads";

export const metadata: Metadata = {
  ...pageSeo({
    title: "Food",
    description: "Order food from kitchens in your city.",
    path: "/food",
  }),
};

export default async function FoodPage() {
  const city = await currentCity();
  const restaurants = filterByCity(
    await publicReads.restaurants(),
    city,
    (restaurant) => restaurant.neighbourhood,
  );

  return <FoodBrowser restaurants={restaurants} city={city} />;
}
