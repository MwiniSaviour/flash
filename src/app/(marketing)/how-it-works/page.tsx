import type { Metadata } from "next";

import { MarketingPage } from "@/components/marketing/MarketingPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { pageSeo } from "@/lib/seo";
import { breadcrumbNode, webPageNode } from "@/lib/structured-data";

const path = "/how-it-works";

export const metadata: Metadata = pageSeo({
  title: "How ScalDive Works — Tickets, Food, Rides & Parcels in One App",
    absoluteTitle: true,
  description:
    "See how ScalDive works in Wa and Accra: book event tickets, order food, get a ride and send a parcel from one account, with prices shown before you confirm.",
  path,
  keywords: [
    "how ScalDive works",
    "ScalDive app",
    "book events Wa",
    "order food Wa",
    "book ride Wa",
    "send parcel Wa",
    "ScalDive guide",
  ],
});

export default function HowItWorksPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            webPageNode({
              name: "How ScalDive Works",
              description:
                "How to book event tickets, order food, get a ride and send a parcel with ScalDive.",
              path,
            }),
            breadcrumbNode([
              { name: "ScalDive", path: "/" },
              { name: "How it works", path },
            ]),
          ],
        }}
      />
      <MarketingPage
        title="How ScalDive works"
        intro="One account covers all four services. Here is what happens from the moment you open ScalDive to the moment the ticket is scanned, the food arrives, the ride drops you off or the parcel is delivered."
        cta={{ href: "/sign-up", label: "Create an account" }}
        sections={[
          {
            heading: "Event tickets",
            bullets: [
              "Open Events and choose what you want to attend. Each listing shows the date, start time, venue and neighbourhood.",
              "Pick a ticket tier and quantity. The price is shown in Ghana cedis before you confirm.",
              "Your ticket is saved in My Tickets with a scannable code for the gate.",
            ],
            links: [
              { href: "/events", label: "Browse events" },
              { href: "/event-tickets-wa", label: "Event tickets in Wa" },
            ],
          },
          {
            heading: "Food delivery",
            bullets: [
              "Open Food and choose a kitchen. Its page shows the cuisine, neighbourhood, delivery fee, estimated time and the full menu.",
              "Add dishes with the portion size and extras you want. The cart shows the food total and delivery fee.",
              "Confirm your address and place the order. Track it from accepted to delivered.",
            ],
            links: [
              { href: "/food", label: "Browse kitchens" },
              { href: "/food-delivery-wa", label: "Food delivery in Wa" },
            ],
          },
          {
            heading: "Rides",
            bullets: [
              "Open Ride and enter your pickup and destination, or choose a saved place.",
              "Compare ride classes, seats and fares. The fare is shown before you book.",
              "Confirm the ride and follow the trip to your drop-off.",
            ],
            links: [
              { href: "/ride", label: "Book a ride" },
              { href: "/ride-hailing-wa", label: "Rides in Wa" },
            ],
          },
          {
            heading: "Parcels",
            bullets: [
              "Open Parcel, choose the parcel type and add a short description of the contents.",
              "Set the pickup and drop-off addresses and see the fare before you confirm.",
              "Track the delivery from pickup to drop-off and keep the reference in your bookings.",
            ],
            links: [
              { href: "/parcel", label: "Send a parcel" },
              { href: "/parcel-delivery-wa", label: "Parcel delivery in Wa" },
            ],
          },
          {
            heading: "One account, one history",
            paragraphs: [
              "Tickets, food orders, rides and parcels all sit under the same ScalDive account. My Bookings keeps the history and receipts, saved places speed up the next ride or delivery, and support can see the same reference you see.",
            ],
          },
        ]}
      />
    </>
  );
}
