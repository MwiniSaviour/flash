import type { Metadata } from "next";

import { MarketingPage } from "@/components/marketing/MarketingPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { pageSeo } from "@/lib/seo";
import { breadcrumbNode, faqNode, webPageNode } from "@/lib/structured-data";

const path = "/things-to-do-in-wa";

export const metadata: Metadata = pageSeo({
  title: "Things to Do in Wa, Ghana — Events, Food & Days Out",
  description:
    "Discover things to do in Wa, Ghana: live music, festivals, community events, local food and easy rides across town. ScalDive puts the plan and the booking in one app.",
  path,
  keywords: [
    "things to do in Wa",
    "things to do in Wa Ghana",
    "Wa events",
    "Wa nightlife",
    "live music Wa",
    "festivals Wa",
    "Wa restaurants",
    "visit Wa Ghana",
  ],
});

const faqs = [
  {
    question: "What is there to do in Wa, Ghana?",
    answer:
      "Wa has live music, community events, festivals, church and sports gatherings, plus local kitchens and food spots. ScalDive lists what is on with the date, venue and ticket details when tickets are sold.",
  },
  {
    question: "Where can I find events in Wa?",
    answer:
      "Open the Events page on ScalDive to see upcoming events. Wa is our home market and listings are added as venues and promoters join.",
  },
  {
    question: "How do I get around Wa for a night out?",
    answer:
      "Book a ride in ScalDive from your pickup to the venue and back. The fare is shown before you confirm.",
  },
];

export default function ThingsToDoWaPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            webPageNode({
              name: "Things to Do in Wa, Ghana",
              description:
                "Events, food and things to do in Wa, Ghana, with tickets, rides and food delivery on ScalDive.",
              path,
            }),
            breadcrumbNode([
              { name: "ScalDive", path: "/" },
              { name: "Wa", path: "/wa" },
              { name: "Things to do", path },
            ]),
            faqNode(faqs),
          ],
        }}
      />
      <MarketingPage
        title="Things to do in Wa, Ghana"
        intro="Wa is a university town with a steady calendar of live music, community events, festivals and food. ScalDive is building the easiest way to find what is on — and to book the ticket, the table and the ride in one place."
        cta={{ href: "/events", label: "See what is on" }}
        sections={[
          {
            heading: "Find the event, not the flyer",
            paragraphs: [
              "Most event information in Wa moves through flyers, status updates and word of mouth. ScalDive gives each event a page with the venue, date, start time, description and ticket tiers, so you can decide without chasing a poster.",
              "If tickets are sold, you can book them in the app and show the code at the gate. If an event is free, the page still tells you where and when to go.",
            ],
            links: [
              { href: "/events", label: "Upcoming events" },
              { href: "/event-tickets-wa", label: "Event tickets in Wa" },
            ],
          },
          {
            heading: "Make a day of it",
            bullets: [
              "Start with lunch or dinner from a local kitchen and have it delivered.",
              "Book a ride to the venue for the show, with the fare shown upfront.",
              "Find the next event on the Events page and keep the ticket in your account.",
              "Need to send something across town? Book a parcel from the same app.",
            ],
            links: [
              { href: "/food-delivery-wa", label: "Food delivery in Wa" },
              { href: "/ride-hailing-wa", label: "Book a ride in Wa" },
              { href: "/parcel-delivery-wa", label: "Send a parcel in Wa" },
            ],
          },
          {
            heading: "For Wa organisers",
            paragraphs: [
              "If you run a venue, promote events or host community gatherings, publish them on ScalDive. A real event page, real ticket tiers and a door list are better for everyone than a flyer that cannot be searched.",
            ],
            links: [
              { href: "/for-business", label: "Partner with ScalDive" },
              { href: "/business/apply", label: "List your event" },
            ],
          },
          {
            heading: "Wa first",
            paragraphs: [
              "ScalDive is a ScalMint product built in Wa. The town leads our roadmap and our content while our first live listings in Accra are already in the app. As Wa venues and kitchens join, their listings appear here.",
            ],
            links: [{ href: "/wa", label: "ScalDive in Wa" }],
          },
        ]}
        faqs={faqs}
      />
    </>
  );
}
