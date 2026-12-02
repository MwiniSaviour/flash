import type { Metadata } from "next";

/**
 * Shared search and social metadata. Canonical URLs are absolute against the
 * root layout's metadataBase, so they follow the configured production origin
 * instead of the preview host Google might otherwise index.
 */
export const SITE_NAME = "ScalDive";
export const SITE_DESCRIPTION =
  "Book event tickets, rides, food and parcels in one place with ScalDive. Find what is on, get there, and have dinner waiting when you arrive.";
export const OG_IMAGE = "/og-image.png";

export function pageSeo({
  title,
  description = SITE_DESCRIPTION,
  path,
  image = OG_IMAGE,
}: {
  title: string;
  description?: string;
  path: string;
  image?: string;
}): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      title,
      description,
      url: path,
      images: [{ url: image, width: 1200, height: 630, alt: "ScalDive" }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

export const noIndex: Metadata["robots"] = { index: false, follow: false };
