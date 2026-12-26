import type { MetadataRoute } from "next";

import { getEnv } from "@/lib/env";
import { listEvents, listRestaurants } from "@/lib/flash/repository";

export const revalidate = 3600;

/**
 * The sitemap: every public destination, the Wa-first service pages, the
 * published legal documents and every event and kitchen that can be booked.
 * Account and console routes stay out because they carry private data.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getEnv().siteUrl.replace(/\/+$/, "");
  const today = new Date().toISOString().slice(0, 10);

  const [events, restaurants] = await Promise.all([
    listEvents().catch(() => []),
    listRestaurants().catch(() => []),
  ]);

  const publicPaths: {
    path: string;
    priority: number;
    changeFrequency: "daily" | "weekly" | "monthly" | "yearly";
  }[] = [
    { path: "", priority: 1, changeFrequency: "daily" },
    { path: "/wa", priority: 0.9, changeFrequency: "weekly" },
    { path: "/event-tickets-wa", priority: 0.85, changeFrequency: "weekly" },
    { path: "/food-delivery-wa", priority: 0.85, changeFrequency: "weekly" },
    { path: "/ride-hailing-wa", priority: 0.85, changeFrequency: "weekly" },
    { path: "/parcel-delivery-wa", priority: 0.85, changeFrequency: "weekly" },
    { path: "/things-to-do-in-wa", priority: 0.8, changeFrequency: "weekly" },
    { path: "/events", priority: 0.8, changeFrequency: "daily" },
    { path: "/food", priority: 0.8, changeFrequency: "daily" },
    { path: "/ride", priority: 0.75, changeFrequency: "weekly" },
    { path: "/parcel", priority: 0.75, changeFrequency: "weekly" },
    { path: "/about", priority: 0.6, changeFrequency: "monthly" },
    { path: "/how-it-works", priority: 0.6, changeFrequency: "monthly" },
    { path: "/faq", priority: 0.6, changeFrequency: "monthly" },
    { path: "/contact", priority: 0.5, changeFrequency: "monthly" },
    { path: "/for-business", priority: 0.6, changeFrequency: "monthly" },
    { path: "/blog", priority: 0.5, changeFrequency: "monthly" },
    { path: "/business/apply", priority: 0.5, changeFrequency: "monthly" },
    { path: "/terms", priority: 0.3, changeFrequency: "yearly" },
    { path: "/privacy", priority: 0.3, changeFrequency: "yearly" },
    { path: "/cookies", priority: 0.3, changeFrequency: "yearly" },
    { path: "/refunds", priority: 0.3, changeFrequency: "yearly" },
    { path: "/business-terms", priority: 0.3, changeFrequency: "yearly" },
    { path: "/data-deletion", priority: 0.3, changeFrequency: "yearly" },
    { path: "/data-safety", priority: 0.3, changeFrequency: "yearly" },
  ];

  const staticRoutes: MetadataRoute.Sitemap = publicPaths.map((item) => ({
    url: `${base}${item.path}`,
    changeFrequency: item.changeFrequency,
    priority: item.priority,
  }));

  const eventRoutes: MetadataRoute.Sitemap = events
    .filter((event) => (event.endDate ?? event.date) >= today)
    .map((event) => ({
      url: `${base}/events/${event.slug}`,
      changeFrequency: "weekly",
      priority: 0.65,
    }));

  const foodRoutes: MetadataRoute.Sitemap = restaurants.map((restaurant) => ({
    url: `${base}/food/${restaurant.slug}`,
    changeFrequency: "weekly",
    priority: 0.65,
  }));

  return [...staticRoutes, ...eventRoutes, ...foodRoutes];
}
