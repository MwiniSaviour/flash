import type { MetadataRoute } from "next";

import { getEnv } from "@/lib/env";
import { listEvents, listRestaurants } from "@/lib/flash/repository";

export const revalidate = 3600;

/**
 * The sitemap: public destinations, the published legal documents and every
 * event and kitchen that can be booked. Account and console routes are kept out
 * because they carry one customer's private data.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getEnv().siteUrl;
  const now = new Date();

  // A paused database must not fail the whole build: the static routes still
  // describe the app, and ISR picks the live ones up later.
  const [events, restaurants] = await Promise.all([
    listEvents().catch(() => []),
    listRestaurants().catch(() => []),
  ]);

  const publicPaths = [
    "",
    "/events",
    "/food",
    "/ride",
    "/parcel",
    "/business/apply",
    "/terms",
    "/privacy",
    "/cookies",
    "/refunds",
    "/business-terms",
    "/data-deletion",
    "/data-safety",
  ];

  const staticRoutes: MetadataRoute.Sitemap = publicPaths.map((path) => ({
    url: `${base}${path}`,
    lastModified: now,
    changeFrequency: path === "" ? ("daily" as const) : ("monthly" as const),
    priority: path === "" ? 1 : path.startsWith("/business") ? 0.5 : 0.7,
  }));

  const eventRoutes: MetadataRoute.Sitemap = events.map((event) => ({
    url: `${base}/events/${event.slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  const foodRoutes: MetadataRoute.Sitemap = restaurants.map((restaurant) => ({
    url: `${base}/food/${restaurant.slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  return [...staticRoutes, ...eventRoutes, ...foodRoutes];
}
