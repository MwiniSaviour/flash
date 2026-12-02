import type { MetadataRoute } from "next";

import { getEnv } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  const base = getEnv().siteUrl;

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/admin",
          "/bookings",
          "/dashboard",
          "/orders/",
          "/profile",
          "/rides/",
          "/parcels/",
          "/tickets/",
          "/track",
          "/search",
        ],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
