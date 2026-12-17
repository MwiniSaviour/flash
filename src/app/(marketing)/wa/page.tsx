import type { Metadata } from "next";

import { MarketingPage } from "@/components/marketing/MarketingPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { pageSeo } from "@/lib/seo";
import { breadcrumbNode, faqNode, webPageNode } from "@/lib/structured-data";

const path = "/wa";

export const metadata: Metadata = pageSeo({
  title: "ScalDive in Wa, Ghana — Event Tickets, Food Delivery, Rides & Parcels",
    absoluteTitle: true,
  description:
    "ScalDive is built in Wa, Ghana. Buy event tickets, order food, book a ride and send a parcel from one app — Wa first, with Accra live today.",
  path,
});

const faqs = [
  {
    question: "Is ScalDive available in Wa?",
    answer:
      "ScalDive is built in Wa and Wa is our first market. We are onboarding Wa venues, kitchens and drivers while the first live listings in Accra are already in the app.",
  },
  {
    question: "What can I do with ScalDive in Wa?",
    answer:
      "ScalDive brings four everyday services into one app: event tickets, food delivery, rides and parcel delivery. You can browse events and kitchens, book a ride and send a parcel from the same account.",
  },
  {
    question: "How do I list my Wa business on ScalDive?",
    answer:
      "Venues, promoters, kitchens and drivers can apply through the business page. Once approved, the ScalDive console lets you publish what you sell, set prices and manage incoming orders.",
  },
];

export default function WaPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            webPageNode({
              name: "ScalDive in Wa, Ghana",
              description:
                "Event tickets, food delivery, rides and parcel delivery in Wa, Ghana from ScalDive by ScalMint.",
              path,
            }),
            breadcrumbNode([
              { name: "ScalDive", path: "/" },
              { name: "Wa", path },
            ]),
            faqNode(faqs),
          ],
        }}
      />
      <MarketingPage
        title="ScalDive in Wa: tickets, food, rides and parcels in one app"
        intro="Wa is our home base. ScalDive is being built in Wa and for Wa first — a single app for event tickets, food delivery, rides and parcel delivery, without bouncing between four different services."
        cta={{ href: "/sign-up", label: "Create a ScalDive account" }}
        sections={[
          {
            heading: "One account for the everyday",
            paragraphs: [
              "ScalDive brings the things you already do in Wa into one place. Find something on this week, book a seat, order dinner, get a ride across town and send a parcel to the other side of the town — all from the same account and the same wallet of saved places.",
              "We are starting in Wa because it is where the team lives and where we can build properly. That means local venues, local kitchens and local drivers, with support that understands the town.",
            ],
            links: [
              { href: "/event-tickets-wa", label: "Event tickets in Wa" },
              { href: "/food-delivery-wa", label: "Food delivery in Wa" },
              { href: "/ride-hailing-wa", label: "Rides in Wa" },
              { href: "/parcel-delivery-wa", label: "Parcel delivery in Wa" },
            ],
          },
          {
            heading: "Wa first, with Accra live today",
            paragraphs: [
              "Our first live marketplace listings are in Accra, so you can already browse events and kitchens there. Wa is next in line, and it leads the product: the brand, the service pages and the roadmap all start in Wa.",
              "If you run a venue, kitchen or transport business in Wa, we want to hear from you. Early partners help shape how ScalDive works for the town instead of having a city app dropped on top of it.",
            ],
            links: [
              { href: "/events", label: "Browse events" },
              { href: "/food", label: "Browse kitchens" },
              { href: "/for-business", label: "Partner with ScalDive" },
            ],
          },
          {
            heading: "What we are getting right",
            bullets: [
              "Prices and delivery fees are shown before you confirm, in Ghana cedis.",
              "One account keeps your tickets, bookings, orders and saved places together.",
              "Support is local. ScalDive is a ScalMint product, based in Piisi, Wa.",
              "No fake listings or invented reviews. What is on the page is what is available.",
            ],
          },
        ]}
        faqs={faqs}
      />
    </>
  );
}
