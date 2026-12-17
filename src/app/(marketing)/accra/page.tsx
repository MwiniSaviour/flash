import type { Metadata } from "next";

import { MarketingPage } from "@/components/marketing/MarketingPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { pageSeo } from "@/lib/seo";
import { breadcrumbNode, faqNode, webPageNode } from "@/lib/structured-data";

const path = "/accra";

export const metadata: Metadata = pageSeo({
  title: "ScalDive in Accra — Event Tickets, Food Delivery, Rides & Parcels",
    absoluteTitle: true,
  description:
    "ScalDive in Accra: browse event tickets, order food from local kitchens, book a ride and send a parcel. Wa is our home market; Accra is live today.",
  path,
  keywords: [
    "ScalDive Accra",
    "event tickets Accra",
    "food delivery Accra",
    "rides Accra",
    "parcel delivery Accra",
    "Accra events",
    "Accra restaurants",
    "Accra delivery app",
  ],
});

const faqs = [
  {
    question: "Is ScalDive live in Accra?",
    answer:
      "Yes. Our first live marketplace listings are in Accra, so you can browse events and kitchens, book a ride and send a parcel there today.",
  },
  {
    question: "Why is Wa mentioned first?",
    answer:
      "Wa is where ScalDive is built and our home market. Wa leads the roadmap and our content, while Accra is the first city with live listings as we bring Wa partners on board.",
  },
  {
    question: "Can I use the same account in Wa and Accra?",
    answer:
      "Yes. One ScalDive account keeps your tickets, food orders, rides, parcels and saved places across both cities.",
  },
];

export default function AccraPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            webPageNode({
              name: "ScalDive in Accra",
              description:
                "Event tickets, food delivery, rides and parcel delivery in Accra on ScalDive by ScalMint.",
              path,
            }),
            breadcrumbNode([
              { name: "ScalDive", path: "/" },
              { name: "Accra", path },
            ]),
            faqNode(faqs),
          ],
        }}
      />
      <MarketingPage
        title="ScalDive in Accra: tickets, food, rides and parcels"
        intro="Accra is where our first live listings are. Browse events, order from local kitchens, book a ride and send a parcel from one ScalDive account while we build the same experience in Wa, our home market."
        cta={{ href: "/events", label: "Browse events in Accra" }}
        sections={[
          {
            heading: "What is live in Accra",
            paragraphs: [
              "Events across Accra — from live music and festivals to comedy and food nights — are listed with dates, venues, ticket tiers and prices. Kitchens across Osu, Labadi, East Legon, Airport Residential, Cantonments, Ridge, Independence and Madina have full menus with delivery fees and times.",
              "Rides and parcel delivery are available from the same account. Fares are shown before you confirm.",
            ],
            links: [
              { href: "/events", label: "Events in Accra" },
              { href: "/food", label: "Food delivery in Accra" },
              { href: "/ride", label: "Book a ride in Accra" },
              { href: "/parcel", label: "Send a parcel in Accra" },
            ],
          },
          {
            heading: "One account across both cities",
            paragraphs: [
              "Your ScalDive account is not tied to one city. Tickets, bookings, orders, saved places and receipts stay together whether you are in Accra or Wa.",
            ],
          },
          {
            heading: "Wa is still first",
            paragraphs: [
              "ScalDive is a ScalMint product built in Piisi, Wa. Wa is our home market and the first place we are building for; Accra is the first city with live listings. Read more about the Wa rollout and the services we are bringing there.",
            ],
            links: [{ href: "/wa", label: "ScalDive in Wa" }],
          },
        ]}
        faqs={faqs}
      />
    </>
  );
}
