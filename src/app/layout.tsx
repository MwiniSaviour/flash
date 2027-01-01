import type { Metadata, Viewport } from "next";

import "@fontsource-variable/inter";
import "./globals.css";

import { CapacitorBackButton } from "@/components/CapacitorBackButton";
import { GoogleTagManager } from "@/components/seo/GoogleTagManager";
import { JsonLd } from "@/components/seo/JsonLd";
import { OfflineBridge } from "@/components/offline/OfflineBridge";
import { PushRegistrationBridge } from "@/components/flash/PushRegistrationBridge";
import { ToastProvider } from "@/components/flash/ToastProvider";
import { SessionProvider } from "@/lib/auth/session";
import { getEnv } from "@/lib/env";
import {
  OG_IMAGE,
  OG_IMAGE_ALT,
  SITE_DESCRIPTION,
  SITE_KEYWORDS,
  SITE_NAME,
  absoluteUrl,
} from "@/lib/seo";
import {
  organizationNode,
  siteNavigationNode,
  webApplicationNode,
  websiteNode,
} from "@/lib/structured-data";

const verification: NonNullable<Metadata["verification"]> = {};
if (process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION) {
  verification.google = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION;
}
if (process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION) {
  verification.other = {
    "msvalidate.01": process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION,
  };
}

export const metadata: Metadata = {
  metadataBase: new URL(getEnv().siteUrl),
  title: {
    default: "ScalDive — Event Tickets, Food Delivery, Rides & Parcels in Ghana",
    template: "%s | ScalDive",
  },
  description: SITE_DESCRIPTION,
  keywords: SITE_KEYWORDS,
  applicationName: SITE_NAME,
  authors: [{ name: "ScalMint", url: absoluteUrl("/about") }],
  creator: "ScalMint",
  publisher: "ScalMint",
  alternates: { canonical: "/" },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  ...(Object.keys(verification).length > 0 ? { verification } : {}),
  appleWebApp: {
    capable: true,
    title: SITE_NAME,
    statusBarStyle: "default",
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    url: "/",
    locale: "en_GH",
    title: "ScalDive — Event Tickets, Food Delivery, Rides & Parcels in Ghana",
    description: SITE_DESCRIPTION,
    images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: OG_IMAGE_ALT }],
  },
  twitter: {
    card: "summary_large_image",
    title: "ScalDive — Event Tickets, Food Delivery, Rides & Parcels in Ghana",
    description: SITE_DESCRIPTION,
    images: [{ url: OG_IMAGE, alt: OG_IMAGE_ALT }],
  },
};

export const viewport: Viewport = {
  themeColor: "#f7f5f1",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    organizationNode(),
    websiteNode(),
    webApplicationNode(),
    siteNavigationNode(),
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GH">
      <head>
        <GoogleTagManager />
        <link rel="preconnect" href="https://res.cloudinary.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://tiles.openfreemap.org" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://photon.komoot.io" />
        <JsonLd data={structuredData} />
      </head>
      <body className="min-h-dvh bg-paper text-ink antialiased">
        <SessionProvider>
          <ToastProvider>
            <OfflineBridge />
            <PushRegistrationBridge />
            {children}
          </ToastProvider>
        </SessionProvider>
        <CapacitorBackButton />
      </body>
    </html>
  );
}
