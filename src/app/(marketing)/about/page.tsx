import type { Metadata } from "next";

import { MarketingPage } from "@/components/marketing/MarketingPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { operator } from "@/lib/legal/entity";
import { pageSeo } from "@/lib/seo";
import { breadcrumbNode, webPageNode } from "@/lib/structured-data";

const path = "/about";

export const metadata: Metadata = pageSeo({
  title: "About ScalDive — Built in Wa, Ghana by ScalMint",
    absoluteTitle: true,
  description:
    "ScalDive is a ScalMint product built in Wa, Ghana. One app for event tickets, food delivery, rides and parcel delivery — Wa first, expanding across Ghana.",
  path,
  keywords: [
    "About ScalDive",
    "ScalDive ScalMint",
    "ScalDive Wa Ghana",
    "ScalMint",
    "Wa technology company",
    "Ghana delivery app",
    "Ghana ticketing app",
  ],
});

export default function AboutPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            webPageNode({
              name: "About ScalDive",
              description:
                "ScalDive is a ScalMint product built in Wa, Ghana, bringing event tickets, food delivery, rides and parcel delivery into one app.",
              path,
              type: "AboutPage",
            }),
            breadcrumbNode([
              { name: "ScalDive", path: "/" },
              { name: "About", path },
            ]),
          ],
        }}
      />
      <MarketingPage
        title="About ScalDive"
        intro="ScalDive is one app for the everyday things that usually take four apps: event tickets, food delivery, rides and parcel delivery. It is built in Wa, Ghana by ScalMint, and Wa is the market we are building for first."
        cta={{ href: "/wa", label: "See ScalDive in Wa" }}
        sections={[
          {
            heading: "Why ScalDive exists",
            paragraphs: [
              "In Wa, getting something done often means moving between a flyer for an event, a phone call to a kitchen, a roadside taxi and a friend who can carry a parcel. Each service works on its own, but none of them know about the others — and none of them are built around how people in Wa actually get through a day.",
              "ScalDive puts those services in one place. One account, one set of saved places, one place to see what you have booked and what is on the way. The aim is simple: fewer phone calls, fewer screens, fewer surprises.",
            ],
          },
          {
            heading: "What ScalDive does",
            bullets: [
              "Event tickets — discover events, choose a tier and keep the ticket on your phone.",
              "Food delivery — browse local kitchens, see the menu and delivery fee, then order and track.",
              "Rides — see the fare before you confirm and choose the vehicle that fits the trip.",
              "Parcels — book a courier for documents, electronics, clothes or groceries and track the delivery.",
            ],
            links: [
              { href: "/event-tickets-wa", label: "Event tickets in Wa" },
              { href: "/food-delivery-wa", label: "Food delivery in Wa" },
              { href: "/ride-hailing-wa", label: "Rides in Wa" },
              { href: "/parcel-delivery-wa", label: "Parcel delivery in Wa" },
            ],
          },
          {
            heading: "Wa first",
            paragraphs: [
              "Wa is our home. It is where the team is, where the company is registered and where we want ScalDive to work properly before it goes anywhere else. That is why Wa leads our roadmap, our support and our content.",
              "Our first live marketplace listings are in Accra while we bring Wa venues, kitchens and drivers on board. One account works across both cities.",
            ],
            links: [
              { href: "/wa", label: "ScalDive in Wa" },
              { href: "/accra", label: "ScalDive in Accra" },
            ],
          },
          {
            heading: "The company",
            paragraphs: [
              `ScalDive is a product of ${operator.legalName}. The company is based at ${operator.address}. You can reach the team on ${operator.telephone} or at ${operator.email}.`,
            ],
            links: [
              { href: "/contact", label: "Contact ScalDive" },
              { href: "/terms", label: "Terms of Use" },
              { href: "/privacy", label: "Privacy Policy" },
            ],
          },
        ]}
      />
    </>
  );
}
