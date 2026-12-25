import type { Metadata } from "next";

import { MarketingPage } from "@/components/marketing/MarketingPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { UNIFIED_DRIVER_APPLICATION_URL } from "@/lib/flash/links";
import { pageSeo } from "@/lib/seo";
import { breadcrumbNode, faqNode, webPageNode } from "@/lib/structured-data";

const path = "/for-business";

export const metadata: Metadata = pageSeo({
  title: "Run a Venue, Kitchen or Transport Business on ScalDive",
    absoluteTitle: true,
  description:
    "List your event venue, kitchen or transport business on ScalDive. Publish what you sell, set your prices and manage orders from one console in Wa, Ghana.",
  path,
  keywords: [
    "ScalDive business",
    "list event on ScalDive",
    "list kitchen ScalDive",
    "drive with ScalDive",
    "sell tickets Wa",
    "food business Wa",
    "driver partner Wa",
    "ScalDive partner",
  ],
});

const faqs = [
  {
    question: "Who can join ScalDive as a business?",
    answer:
      "Event promoters and venues, kitchens and food businesses, and drivers with a keke, taxi, minibus, bus, motorbike or other vehicle can apply. Tell us what you run and where you operate.",
  },
  {
    question: "What do I get after approval?",
    answer:
      "Approved partners get a ScalDive console to publish listings, set prices, add offers and manage the orders or bookings that come in.",
  },
  {
    question: "How long does approval take?",
    answer:
      "The team reviews each application before opening the console, so the timing depends on the details you send and the checks needed for your business.",
  },
];

export default function ForBusinessPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            webPageNode({
              name: "Run a Business on ScalDive",
              description:
                "List a venue, kitchen or transport business on ScalDive in Wa, Ghana.",
              path,
            }),
            breadcrumbNode([
              { name: "ScalDive", path: "/" },
              { name: "For business", path },
            ]),
            faqNode(faqs),
          ],
        }}
      />
      <MarketingPage
        title="Run your venue, kitchen or transport business on ScalDive"
        intro="ScalDive is building the marketplace for event tickets, food, rides and parcels in Wa. If you run a venue, cook for customers or drive for a living, apply to join and get a proper storefront inside the app."
        cta={{ href: "/business/apply", label: "Apply to join ScalDive" }}
        sections={[
          {
            heading: "Event promoters and venues",
            paragraphs: [
              "Publish your event as a real page instead of a flyer that disappears. Set ticket tiers and prices, describe what is included, and manage the door list from the console.",
              "Your event sits next to kitchens, rides and parcels people already use, so the audience is in the app before the night begins.",
            ],
            links: [
              { href: "/event-tickets-wa", label: "Event tickets in Wa" },
              { href: "/business/apply", label: "Apply as a promoter or venue" },
            ],
          },
          {
            heading: "Kitchens and food businesses",
            paragraphs: [
              "Give your kitchen a storefront with your full menu, portion sizes and extras. Set your prices and delivery fee, add an offer when it suits you, and receive orders in one console.",
              "We are onboarding Wa kitchens first.",
            ],
            links: [
              { href: "/food-delivery-wa", label: "Food delivery in Wa" },
              { href: "/business/apply", label: "Apply as a kitchen" },
            ],
          },
          {
            heading: "Drivers and couriers",
            paragraphs: [
              "If you ride a motorbike, drive a keke, taxi, minibus or bus, or run a vehicle that can carry people or parcels, apply to take trip and delivery requests through ScalDive.",
            ],
            links: [
              { href: "/ride-hailing-wa", label: "Rides in Wa" },
              { href: "/parcel-delivery-wa", label: "Parcel delivery in Wa" },
              { href: UNIFIED_DRIVER_APPLICATION_URL, label: "Apply as a driver" },
            ],
          },
          {
            heading: "What you can manage",
            bullets: [
              "Publish and update what you sell from the ScalDive console.",
              "Set prices in Ghana cedis and show what is available.",
              "Add an offer or promotion when you want to fill a quiet period.",
              "Manage the bookings, orders and requests that come in.",
            ],
          },
        ]}
        faqs={faqs}
      />
    </>
  );
}
