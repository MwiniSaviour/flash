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

const path = "/parcel-delivery-wa";

export const metadata: Metadata = pageSeo({
  title: "Send a Parcel in Wa, Ghana — Documents, Electronics & Groceries",
  description:
    "Send a parcel in Wa, Ghana with ScalDive. Book a courier for documents, electronics, clothes or groceries, see the price before you confirm and track the delivery.",
  path,
  keywords: [
    "parcel delivery Wa",
    "courier Wa",
    "send a parcel Wa",
    "delivery service Wa Ghana",
    "same day courier Wa",
    "parcel delivery Ghana",
    "send documents Wa",
  ],
});

const faqs = [
  {
    question: "What can I send with ScalDive in Wa?",
    answer:
      "ScalDive is set up for everyday parcels: documents, electronics, clothes, groceries and small packages. Choose the parcel type and describe what is inside when you book.",
  },
  {
    question: "How much does parcel delivery cost?",
    answer:
      "The price depends on the pickup and drop-off distance and the parcel type. ScalDive shows the fare before you confirm the booking.",
  },
  {
    question: "Can I track my parcel?",
    answer:
      "Yes. After booking, the delivery appears in Track with its status from pickup to drop-off and the reference for your records.",
  },
];

export default function ParcelDeliveryWaPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            webPageNode({
              name: "Send a Parcel in Wa, Ghana",
              description:
                "Parcel and courier delivery in Wa, Ghana with ScalDive, with upfront fares and tracking.",
              path,
            }),
            breadcrumbNode([
              { name: "ScalDive", path: "/" },
              { name: "Wa", path: "/wa" },
              { name: "Parcel delivery", path },
            ]),
            serviceNode({
              name: "ScalDive parcel delivery",
              description:
                "Parcel delivery in Wa, Ghana for documents, electronics, clothes and groceries.",
              path,
              serviceType: "Parcel delivery",
              area: "Wa",
            }),
            faqNode(faqs),
          ],
        }}
      />
      <MarketingPage
        title="Send a parcel in Wa, Ghana"
        intro="ScalDive makes sending a parcel across Wa simple. Tell us what you are sending, where it is going and when it needs to arrive — then see the price before you book and follow the delivery from pickup to drop-off."
        cta={{ href: "/parcel", label: "Send a parcel" }}
        sections={[
          {
            heading: "Everyday parcels, without the queue",
            paragraphs: [
              "Need to get a document to an office, send clothes to a relative or move groceries across town? ScalDive books a courier from your phone and keeps the delivery details in one place.",
              "Choose the parcel type, add a short description, set the pickup and drop-off and confirm the fare. The recipient does not need an app to receive the parcel.",
            ],
            links: [
              { href: "/parcel", label: "Open Parcel" },
              { href: "/wa", label: "ScalDive in Wa" },
              { href: "/ride-hailing-wa", label: "Book a ride instead" },
            ],
          },
          {
            heading: "How sending a parcel works",
            bullets: [
              "Choose the parcel type and describe the contents so the courier knows what they are carrying.",
              "Set the pickup and drop-off addresses and see the price before you confirm.",
              "Track the delivery from accepted to picked up to delivered.",
              "Keep the reference in your bookings for your records.",
            ],
          },
          {
            heading: "What you can send",
            bullets: [
              "Documents and letters",
              "Electronics and small devices",
              "Clothes and personal items",
              "Groceries and everyday shopping",
              "Small packages that fit on a bike or in a car",
            ],
          },
          {
            heading: "Couriers in Wa",
            paragraphs: [
              "If you ride a motorbike or drive in Wa, ScalDive can send you parcel jobs alongside ride requests. Apply as a driver partner and tell us what you ride.",
            ],
            links: [
              { href: "/for-business", label: "Deliver with ScalDive" },
              { href: UNIFIED_DRIVER_APPLICATION_URL, label: "Apply as a driver" },
            ],
          },
        ]}
        faqs={faqs}
      />
    </>
  );
}
