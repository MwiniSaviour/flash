import type { Metadata } from "next";

import { MarketingPage } from "@/components/marketing/MarketingPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { pageSeo } from "@/lib/seo";
import {
  breadcrumbNode,
  faqNode,
  serviceNode,
  webPageNode,
} from "@/lib/structured-data";

const path = "/event-tickets-wa";

export const metadata: Metadata = pageSeo({
  title: "Event Tickets in Wa, Ghana — Concerts, Shows & Things to Do",
  description:
    "Find event tickets in Wa, Ghana with ScalDive. Concerts, comedy, festivals and community events — browse what is on, pick a tier and keep your ticket in the app.",
  path,
  keywords: [
    "event tickets Wa",
    "event tickets Wa Ghana",
    "buy tickets Wa",
    "concerts Wa",
    "shows Wa",
    "things to do in Wa",
    "Wa events",
    "event ticketing Ghana",
  ],
});

const faqs = [
  {
    question: "How do I buy an event ticket on ScalDive?",
    answer:
      "Open the event, choose a ticket tier and confirm the booking. Your ticket appears in My Tickets with a scannable code for the gate.",
  },
  {
    question: "Can I buy tickets for someone else?",
    answer:
      "Yes. A ticket lives in your ScalDive account and its code can be shown at the gate. Keep the code private until you are ready to enter.",
  },
  {
    question: "I run events in Wa. How do I sell tickets?",
    answer:
      "Apply through the ScalDive business page. Approved promoters get a console to publish the event, set ticket tiers and prices, and manage the door list.",
  },
];

export default function EventTicketsWaPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            webPageNode({
              name: "Event Tickets in Wa, Ghana",
              description:
                "Event tickets in Wa, Ghana — concerts, shows, festivals and community events on ScalDive.",
              path,
            }),
            breadcrumbNode([
              { name: "ScalDive", path: "/" },
              { name: "Wa", path: "/wa" },
              { name: "Event tickets", path },
            ]),
            serviceNode({
              name: "ScalDive event ticketing",
              description:
                "Event ticket discovery and booking for Wa, Ghana, with tickets stored in the ScalDive app.",
              path,
              serviceType: "Event ticketing",
              area: "Wa",
            }),
            faqNode(faqs),
          ],
        }}
      />
      <MarketingPage
        title="Event tickets in Wa, Ghana"
        intro="ScalDive is bringing event ticketing to Wa: find what is on, pick your ticket tier and keep the pass on your phone. One app for concerts, comedy, festivals and the community events that do not always get a proper ticket page."
        cta={{ href: "/events", label: "Browse events" }}
        sections={[
          {
            heading: "Find something on in Wa",
            paragraphs: [
              "Wa has a busy calendar of live music, church and community events, comedy, festivals and sports. ScalDive puts those events in one list, with the date, venue, start time, ticket price and what is included in each tier.",
              "When you open an event you see the full description, the venue and neighbourhood, and the tiers that are still available. Prices are in Ghana cedis and the amount is confirmed before you book.",
            ],
            links: [
              { href: "/events", label: "Upcoming events" },
              { href: "/things-to-do-in-wa", label: "Things to do in Wa" },
              { href: "/wa", label: "ScalDive in Wa" },
            ],
          },
          {
            heading: "How buying a ticket works",
            bullets: [
              "Open the event and choose a ticket tier — general admission, VIP or another option the promoter has set.",
              "Confirm the quantity and the price. Your ticket is saved to your ScalDive account.",
              "Show the scannable code in My Tickets at the gate. The promoter can check it against the door list.",
              "If an event changes, the details in your ticket reflect the promoter's latest update.",
            ],
          },
          {
            heading: "For Wa promoters and venues",
            paragraphs: [
              "If you run a venue or promote events in Wa, ScalDive gives you a page for the event instead of a flyer that disappears after the weekend. Approved promoters can publish the event, create tiers and prices, and manage the door list from the business console.",
            ],
            links: [
              { href: "/for-business", label: "Run events on ScalDive" },
              { href: "/business/apply", label: "Apply as a promoter" },
            ],
          },
          {
            heading: "Why another ticketing app?",
            paragraphs: [
              "Because the same account also handles the rest of the night. After the show you can order food, book a ride home and send a parcel without creating another profile. ScalDive is a ScalMint product, built in Wa and starting here first.",
            ],
          },
        ]}
        faqs={faqs}
      />
    </>
  );
}
