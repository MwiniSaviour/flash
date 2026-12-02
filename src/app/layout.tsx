import type { Metadata, Viewport } from "next";

import "@fontsource-variable/inter";
import "./globals.css";

import { CapacitorBackButton } from "@/components/CapacitorBackButton";
import { PushRegistrationBridge } from "@/components/flash/PushRegistrationBridge";
import { ToastProvider } from "@/components/flash/ToastProvider";
import { SessionProvider } from "@/lib/auth/session";
import { getEnv } from "@/lib/env";
import { OG_IMAGE, SITE_DESCRIPTION, SITE_NAME } from "@/lib/seo";

export const metadata: Metadata = {
  metadataBase: new URL(getEnv().siteUrl),
  title: {
    default: "ScalDive — tickets, rides and food in one app",
    template: "%s · ScalDive",
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  alternates: { canonical: "/" },
  robots: { index: true, follow: true },
  appleWebApp: {
    capable: true,
    title: SITE_NAME,
    statusBarStyle: "default",
  },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    url: "/",
    title: "ScalDive — tickets, rides and food in one app",
    description: SITE_DESCRIPTION,
    images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: SITE_NAME }],
  },
  twitter: {
    card: "summary_large_image",
    title: "ScalDive — tickets, rides and food in one app",
    description: SITE_DESCRIPTION,
    images: [OG_IMAGE],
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
    {
      "@type": "Organization",
      name: "ScalMint",
      alternateName: SITE_NAME,
      url: getEnv().siteUrl,
      address: {
        "@type": "PostalAddress",
        addressLocality: "Wa",
        addressRegion: "Upper West",
        addressCountry: "GH",
      },
    },
    {
      "@type": "WebSite",
      name: SITE_NAME,
      url: getEnv().siteUrl,
      description: SITE_DESCRIPTION,
      inLanguage: "en",
    },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
      </head>
      <body className="min-h-dvh bg-paper text-ink antialiased">
        <SessionProvider>
          <ToastProvider>
            <PushRegistrationBridge />
            {children}
          </ToastProvider>
        </SessionProvider>
        <CapacitorBackButton />
      </body>
    </html>
  );
}
