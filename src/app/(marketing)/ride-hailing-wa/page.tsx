import type { Metadata } from "next";

import { MarketingPage } from "@/components/marketing/MarketingPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { UNIFIED_DRIVER_APPLICATION_URL } from "@/lib/flash/links";
import { pageSeo } from "@/lib/seo";
import {
  breadcrumbNode,
  faqNode,
  serviceNode,
  webPageNode,
} from "@/lib/structured-data";

const path = "/ride-hailing-wa";

export const metadata: Metadata = pageSeo({
  title: "Book a Ride in Wa, Ghana — Keke, Taxi, Minibus & Bus Fares",
  description:
    "Book a ride in Wa, Ghana with ScalDive. See the fare before you confirm, choose a keke, taxi, minibus or bus, and keep your trips and saved places in one app.",
  path,
  keywords: [
    "ride hailing Wa",
    "book a ride Wa",
    "taxi Wa",
    "taxi Wa Ghana",
    "keke Wa",
    "minibus Wa",
    "bus Wa",
    "Wa transport",
    "ride booking Ghana",
  ],
});

const faqs = [
  {
    question: "How do I book a ride in Wa on ScalDive?",
    answer:
      "Open Ride, enter your pickup and destination, choose a ride class and confirm. The fare is shown before you book, with the estimated distance and time.",
  },
  {
    question: "Which ride classes are available?",
    answer:
      "ScalDive lists Keke, Taxi, Minibus and Bus classes with seats, wait time and price for each option. The classes shown depend on what drivers are available in your area.",
  },
  {
    question: "Can I save places I travel to often?",
    answer:
      "Yes. Saved places let you pick home, work, school or a favourite spot without typing the address again. You can add and remove them from your profile.",
  },
];

export default function RideHailingWaPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            webPageNode({
              name: "Book a Ride in Wa, Ghana",
              description:
                "Book a keke, taxi, minibus or bus ride in Wa, Ghana with ScalDive.",
              path,
            }),
            breadcrumbNode([
              { name: "ScalDive", path: "/" },
              { name: "Wa", path: "/wa" },
              { name: "Rides", path },
            ]),
            serviceNode({
              name: "ScalDive rides",
              description:
                "Ride booking in Wa, Ghana with upfront fares, ride classes and saved places.",
              path,
              serviceType: "Ride-hailing",
              area: "Wa",
            }),
            faqNode(faqs),
          ],
        }}
      />
      <MarketingPage
        title="Book a ride in Wa, Ghana"
        intro="ScalDive is bringing upfront ride booking to Wa. See the fare before you confirm, choose the ride that fits the trip and keep your saved places in the same app you use for tickets, food and parcels."
        cta={{ href: "/ride", label: "Book a ride" }}
        sections={[
          {
            heading: "Know the fare before you go",
            paragraphs: [
              "ScalDive shows the pickup, destination, estimated distance and duration before you confirm. Each ride class lists its seats, expected wait and price in Ghana cedis, so you can choose the right vehicle instead of negotiating at the roadside.",
              "From a quick keke around town to a taxi between towns, a minibus for the group or a coach bus for the long haul, the ride screen compares the options side by side.",
            ],
            links: [
              { href: "/ride", label: "Open Ride" },
              { href: "/wa", label: "ScalDive in Wa" },
              { href: "/parcel-delivery-wa", label: "Send a parcel instead" },
            ],
          },
          {
            heading: "How a ride works",
            bullets: [
              "Enter your pickup and destination, or pick one of your saved places.",
              "Compare ride classes, seats and fares. The quote is shown before you confirm.",
              "Book the ride and follow the trip from the pickup to the drop-off.",
              "Your rides stay in your booking history with the reference for your records.",
            ],
          },
          {
            heading: "Built for Wa's roads",
            paragraphs: [
              "Wa has its own routes, its own busy hours and a mix of taxis, kekes, minibuses and buses. ScalDive starts from Wa so the service fits how people actually move here, with local driver partners and local support.",
              "ScalDive is a ScalMint product based in Piisi, Wa. Driver onboarding is starting in Wa with local partners.",
            ],
          },
          {
            heading: "Drive with ScalDive",
            paragraphs: [
              "If you drive a keke, taxi, minibus or bus in Wa, apply to join as a driver partner. Approved drivers get trip requests through the ScalDive driver tool.",
            ],
            links: [
              { href: "/for-business", label: "Drive with ScalDive" },
              { href: UNIFIED_DRIVER_APPLICATION_URL, label: "Apply as a driver" },
            ],
          },
        ]}
        faqs={faqs}
      />
    </>
  );
}
