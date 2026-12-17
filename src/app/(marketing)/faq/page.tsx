import type { Metadata } from "next";

import { MarketingPage } from "@/components/marketing/MarketingPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { operator } from "@/lib/legal/entity";
import { pageSeo } from "@/lib/seo";
import { breadcrumbNode, faqNode, webPageNode } from "@/lib/structured-data";

const path = "/faq";

export const metadata: Metadata = pageSeo({
  title: "ScalDive Help & FAQ — Tickets, Food, Rides, Parcels & Accounts",
    absoluteTitle: true,
  description:
    "Answers to common questions about ScalDive: event tickets, food delivery, rides, parcel delivery, accounts, tracking, payments, support and listing a business in Wa and Accra.",
  path,
  keywords: [
    "ScalDive help",
    "ScalDive FAQ",
    "ScalDive support",
    "how to use ScalDive",
    "ScalDive account",
    "ScalDive refunds",
    "ScalDive Wa",
  ],
});

const faqs = [
  {
    question: "What is ScalDive?",
    answer:
      "ScalDive is a ScalMint product that brings event tickets, food delivery, rides and parcel delivery into one app. It is built in Wa, Ghana and works across Wa and Accra.",
  },
  {
    question: "Is ScalDive available in Wa?",
    answer:
      "Wa is our home market and where we are building first. We are onboarding Wa venues, kitchens and drivers; the first live marketplace listings are in Accra in the meantime.",
  },
  {
    question: "Is ScalDive available in Accra?",
    answer:
      "Yes. Events, kitchens, rides and parcel delivery are available in Accra today. One ScalDive account works in both Accra and Wa.",
  },
  {
    question: "How do I buy an event ticket?",
    answer:
      "Open Events, choose an event and pick a ticket tier. Confirm the quantity and price, and the ticket appears in My Tickets with a scannable code for the gate.",
  },
  {
    question: "How do I order food?",
    answer:
      "Open Food, choose a kitchen and add dishes to your cart. The cart shows the food total and delivery fee before you confirm the order, and you can track it after.",
  },
  {
    question: "How do I book a ride?",
    answer:
      "Open Ride, enter your pickup and destination and compare ride classes. The fare is shown before you confirm, and the trip stays in your booking history.",
  },
  {
    question: "How do I send a parcel?",
    answer:
      "Open Parcel, choose the parcel type and describe the contents, then set the pickup and drop-off. The fare is shown before you confirm and the delivery can be tracked.",
  },
  {
    question: "Are prices shown before I pay?",
    answer:
      "Yes. Ticket prices, food totals with delivery fees, ride fares and parcel fares are shown in Ghana cedis before you confirm.",
  },
  {
    question: "How do I track an order, ride or parcel?",
    answer:
      "Open Track in ScalDive to see active deliveries and their status. Past orders, rides and tickets are in My Bookings with their reference numbers.",
  },
  {
    question: "How do I contact support?",
    answer: `Call ${operator.telephone} or email ${operator.email}. You can also open Help & Support from your profile for the most common questions.`,
  },
  {
    question: "How do I delete my account and data?",
    answer:
      "You can delete your account from your profile in the app, or follow the steps on the Data Deletion page. The Data Safety page explains what is collected and why.",
  },
  {
    question: "How do I list my venue, kitchen or transport business?",
    answer:
      "Apply through the ScalDive business page. Once approved, you get a console to publish what you sell, set prices and manage incoming orders.",
  },
];

export default function FaqPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            webPageNode({
              name: "ScalDive Help & FAQ",
              description:
                "Common questions about event tickets, food delivery, rides, parcels, accounts and support on ScalDive.",
              path,
              type: "FAQPage",
            }),
            breadcrumbNode([
              { name: "ScalDive", path: "/" },
              { name: "Help & FAQ", path },
            ]),
            faqNode(faqs),
          ],
        }}
      />
      <MarketingPage
        title="ScalDive help and frequently asked questions"
        intro="Everything you need to know about using ScalDive for event tickets, food, rides and parcels — plus how to reach support and how to list a business."
        sections={[
          {
            heading: "Still need a hand?",
            paragraphs: [
              `Call ${operator.telephone} or email ${operator.email}. ScalDive is a ${operator.legalName} product based at ${operator.address}.`,
            ],
            links: [
              { href: "/contact", label: "Contact ScalDive" },
              { href: "/how-it-works", label: "How ScalDive works" },
              { href: "/data-deletion", label: "Delete your data" },
            ],
          },
        ]}
        faqs={faqs}
      />
    </>
  );
}
