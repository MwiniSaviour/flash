/**
 * Seeded sidebar promo banners.
 *
 * Text-led flyers cover the three categories without inventing brand artwork.
 * Real uploads can replace or extend them from /admin/banners.
 */

import type { PromoBanner } from "@/lib/flash/promo-banners";

const SEED_TIME = "2026-12-22T00:00:00.000Z";

export const promoBanners: PromoBanner[] = [
  {
    id: "bnr-scaldive-wa",
    category: "app",
    title: "One app for Ghana",
    body: "Tickets, food, rides and parcels in one place.",
    ctaLabel: "Explore ScalDive",
    ctaHref: "/",
    active: true,
    position: 0,
    createdAt: SEED_TIME,
    updatedAt: SEED_TIME,
  },
  {
    id: "bnr-for-business",
    category: "affiliate",
    title: "Run a kitchen or host events?",
    body: "List your business on ScalDive and reach customers in your city.",
    ctaLabel: "For businesses",
    ctaHref: "/for-business",
    active: true,
    position: 1,
    createdAt: SEED_TIME,
    updatedAt: SEED_TIME,
  },
  {
    id: "bnr-wa-first",
    category: "update",
    title: "Listings by city",
    body: "Every published kitchen and event shows its own city and neighbourhood.",
    ctaLabel: "How it works",
    ctaHref: "/how-it-works",
    active: true,
    position: 2,
    createdAt: SEED_TIME,
    updatedAt: SEED_TIME,
  },
];
