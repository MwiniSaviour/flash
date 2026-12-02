import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { RestaurantDetail } from "@/components/food/RestaurantDetail";
import { publicReads } from "@/lib/flash/public-reads";
import { pageSeo } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const restaurant = await publicReads.restaurant(slug);

  return {
    ...pageSeo({
      title: restaurant?.name ?? "Kitchen",
      description: restaurant?.tagline ?? "Order food on ScalDive.",
      path: `/food/${slug}`,
      image: restaurant?.image.src,
    }),
  };
}

export default async function RestaurantPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const restaurant = await publicReads.restaurant(slug);

  if (!restaurant) notFound();

  return <RestaurantDetail restaurant={restaurant} />;
}
