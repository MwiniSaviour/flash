import type { Metadata } from "next";

import { getEnv } from "@/lib/env";

/**
 * Shared search and social metadata.
 *
 * ScalDive is a Wa-first product: the town is the home market and the entity
 * the site is built to be found for. Accra stays in the copy as the place the
 * first live listings are, but it never leads.
 */
export const SITE_NAME = "ScalDive";
export const SITE_LEGAL_NAME = "ScalMint";
export const SITE_TAGLINE = "Tickets, food, rides and parcels in one app";
export const SITE_DESCRIPTION =
  "ScalDive by ScalMint brings event tickets, food delivery, rides and parcel delivery to Wa, Ghana — and across Ghana.";
export const OG_IMAGE = "/og-image.png";
export const OG_IMAGE_ALT =
  "ScalDive — event tickets, food delivery, rides and parcels in Wa, Ghana";

export const BRAND_NAME_VARIANTS = [
  "ScalDive",
  "scaldive",
  "scalDive",
  "SCALDIVE",
  "Scaldive",
];

export const SITE_KEYWORDS = [
  ...BRAND_NAME_VARIANTS,
  "ScalDive by ScalMint",
  "ScalDive Wa",
  "ScalDive Ghana",
  "event tickets Wa",
  "event tickets Wa Ghana",
  "buy tickets Wa",
  "concerts Wa",
  "things to do in Wa",
  "food delivery Wa",
  "order food online Wa",
  "restaurants Wa",
  "ride hailing Wa",
  "book a taxi Wa",
  "keke Wa",
  "trotro Wa",
  "parcel delivery Wa",
  "courier Wa",
  "send a parcel Wa",
  "event tickets Accra",
  "food delivery Accra",
  "rides Accra",
  "parcel delivery Accra",
  "tickets food rides parcels Ghana",
];

export function absoluteUrl(path = "/") {
  const base = getEnv().siteUrl.replace(/\/+$/, "");
  return path.startsWith("http") ? path : `${base}${path.startsWith("/") ? path : `/${path}`}`;
}

export function pageSeo({
  title,
  description = SITE_DESCRIPTION,
  path,
  image = OG_IMAGE,
  imageAlt = OG_IMAGE_ALT,
  keywords = SITE_KEYWORDS,
  type = "website",
  noindex = false,
  absoluteTitle = false,
}: {
  title: string;
  description?: string;
  path: string;
  image?: string;
  imageAlt?: string;
  keywords?: string[];
  type?: "website" | "article" | "profile";
  noindex?: boolean;
  absoluteTitle?: boolean;
}): Metadata {
  const url = absoluteUrl(path);
  const mergedKeywords = [...new Set([...BRAND_NAME_VARIANTS, ...keywords])];

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    keywords: mergedKeywords,
    alternates: { canonical: path },
    robots: noindex ? noIndex : { index: true, follow: true },
    openGraph: {
      type,
      siteName: SITE_NAME,
      title,
      description,
      url,
      locale: "en_GH",
      images: [{ url: image, width: 1200, height: 630, alt: imageAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url: image, alt: imageAlt }],
    },
  };
}

export const noIndex: Metadata["robots"] = { index: false, follow: false };
