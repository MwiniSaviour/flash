import type { Metadata } from "next";

import { getEnv } from "@/lib/env";

/**
 * Shared search and social metadata.
 *
 * ScalDive lists real kitchens and events across Ghana. The site-level copy is
 * country-wide; city-specific landing pages keep their own local wording.
 */
export const SITE_NAME = "ScalDive";
export const SITE_LEGAL_NAME = "ScalMint";
export const SITE_TAGLINE = "Tickets, food, rides and parcels in one app";
export const SITE_DESCRIPTION =
  "ScalDive brings event tickets, food delivery, rides and parcel delivery across Ghana.";
export const OG_IMAGE = "/og-image.png";
export const OG_IMAGE_ALT =
  "ScalDive — event tickets, food delivery, rides and parcels in Ghana";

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
  "ScalMint",
  "ScalMint Ghana",
  "ScalMint Wa",
  "ScalDive Wa",
  "ScalDive Ghana",
  "event tickets Ghana",
  "event tickets Wa",
  "event tickets Wa Ghana",
  "event tickets Accra",
  "buy tickets Wa",
  "concerts Wa",
  "concerts Ghana",
  "things to do in Wa",
  "things to do in Ghana",
  "food delivery Ghana",
  "food delivery Wa",
  "food delivery Accra",
  "order food online Wa",
  "restaurants Wa",
  "restaurants Accra",
  "ride hailing Ghana",
  "ride hailing Wa",
  "book a taxi Wa",
  "taxi Ghana",
  "keke Wa",
  "minibus Wa",
  "bus Wa",
  "parcel delivery Ghana",
  "parcel delivery Wa",
  "courier Wa",
  "courier Ghana",
  "send a parcel Wa",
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
