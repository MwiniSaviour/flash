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

const path = "/food-delivery-wa";

export const metadata: Metadata = pageSeo({
  title: "Food Delivery in Wa, Ghana — Order From Local Kitchens",
  description:
    "Order food online in Wa, Ghana with ScalDive. Browse local kitchens and menus, see delivery fees before you confirm, and track your order from the kitchen to your door.",
  path,
  keywords: [
    "food delivery Wa",
    "food delivery Wa Ghana",
    "order food online Wa",
    "restaurants Wa",
    "Wa takeaways",
    "local kitchens Wa",
    "delivery Wa",
    "food delivery Ghana",
  ],
});

const faqs = [
  {
    question: "How do I order food in Wa on ScalDive?",
    answer:
      "Open Food, pick a kitchen, add dishes to your cart and confirm the order. The delivery fee and the estimated time are shown before you pay.",
  },
  {
    question: "Can I see the full menu and prices?",
    answer:
      "Yes. Each kitchen page lists its dishes, portion sizes, extras and prices in Ghana cedis. You can also see its neighbourhood, delivery fee and estimated delivery time.",
  },
  {
    question: "I run a kitchen in Wa. How do I join?",
    answer:
      "Apply through the ScalDive business page. Once approved, you get a console to publish your menu, set prices, add an offer and receive orders.",
  },
];

export default function FoodDeliveryWaPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            webPageNode({
              name: "Food Delivery in Wa, Ghana",
              description:
                "Order food online in Wa, Ghana from local kitchens on ScalDive.",
              path,
            }),
            breadcrumbNode([
              { name: "ScalDive", path: "/" },
              { name: "Wa", path: "/wa" },
              { name: "Food delivery", path },
            ]),
            serviceNode({
              name: "ScalDive food delivery",
              description:
                "Food delivery from local kitchens in Wa, Ghana, with menus, delivery fees and order tracking in the ScalDive app.",
              path,
              serviceType: "Food delivery",
            }),
            faqNode(faqs),
          ],
        }}
      />
      <MarketingPage
        title="Food delivery in Wa, Ghana"
        intro="ScalDive is bringing food delivery to Wa with local kitchens, clear menus and fees you can see before you confirm. Order lunch, dinner or a late plate from one app that also handles your tickets, rides and parcels."
        cta={{ href: "/food", label: "Browse kitchens" }}
        sections={[
          {
            heading: "Local kitchens, one menu list",
            paragraphs: [
              "Every kitchen on ScalDive gets a proper page: what it cooks, where it is, its delivery fee, how long delivery usually takes and the full menu with prices. No guessing from a photo posted in a group chat.",
              "You can filter by cuisine — Ghanaian, grill, breakfast, burgers, pizza, seafood, continental and street food — and add a dish with the portion size and extras you want.",
            ],
            links: [
              { href: "/food", label: "All kitchens" },
              { href: "/accra", label: "Food delivery in Accra" },
              { href: "/wa", label: "ScalDive in Wa" },
            ],
          },
          {
            heading: "How ordering works",
            bullets: [
              "Pick a kitchen and add dishes to your cart. The cart shows the food total, delivery fee and final amount in Ghana cedis.",
              "Confirm your delivery address and place the order. The kitchen sees the order in its console.",
              "Track the order from accepted to on the way to delivered, and contact the rider if you need to.",
              "Your past orders and receipts stay in your ScalDive account.",
            ],
          },
          {
            heading: "For Wa kitchens",
            paragraphs: [
              "If you run a kitchen, chop bar, restaurant or home food business in Wa, ScalDive gives you a storefront that is open beyond your regular customers. Publish your menu, set your prices, put an offer on and take orders without building your own app.",
            ],
            links: [
              { href: "/for-business", label: "Run a kitchen on ScalDive" },
              { href: "/business/apply", label: "Apply as a kitchen" },
            ],
          },
          {
            heading: "Built in Wa, with Wa first",
            paragraphs: [
              "ScalDive is a ScalMint product based in Piisi, Wa. Wa leads our roadmap and our service pages. Accra listings are live today while Wa kitchens come on board — and every new kitchen makes the Wa list more useful.",
            ],
          },
        ]}
        faqs={faqs}
      />
    </>
  );
}
