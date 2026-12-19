import type { Metadata } from "next";

import { MarketingPage } from "@/components/marketing/MarketingPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { operator } from "@/lib/legal/entity";
import { pageSeo } from "@/lib/seo";
import { breadcrumbNode, webPageNode } from "@/lib/structured-data";

const path = "/contact";

export const metadata: Metadata = pageSeo({
  title: "Contact ScalDive — Support, Business & Wa Office",
    absoluteTitle: true,
  description:
    "Contact the ScalDive team in Wa, Ghana. Reach customer support, ask about listing a venue, kitchen or transport business, or send a privacy request.",
  path,
  keywords: [
    "contact ScalDive",
    "ScalDive support",
    "ScalDive Wa office",
    "ScalDive phone",
    "ScalDive email",
    "ScalMint contact",
  ],
});

export default function ContactPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            webPageNode({
              name: "Contact ScalDive",
              description:
                "Contact ScalDive in Wa, Ghana for support, business listings and privacy requests.",
              path,
              type: "ContactPage",
            }),
            breadcrumbNode([
              { name: "ScalDive", path: "/" },
              { name: "Contact", path },
            ]),
          ],
        }}
      />
      <MarketingPage
        title="Contact ScalDive"
        intro="ScalDive is built in Wa and supported by a local team. Whether you need help with a booking, want to list your business or have a privacy question, here is how to reach us."
        cta={{ href: "/faq", label: "Read the FAQ first" }}
        sections={[
          {
            heading: "Customer support",
            paragraphs: [
              "For help with a ticket, food order, ride, parcel or your account, call 0552703858 or email the support address below. Have your booking reference ready if you can — it helps us find the right record quickly.",
              `Email: ${operator.email}`,
              `Phone: ${operator.telephone}`,
            ],
            links: [
              { href: "/faq", label: "Help & FAQ" },
              { href: "/how-it-works", label: "How it works" },
              { href: "/data-deletion", label: "Data deletion" },
            ],
          },
          {
            heading: "For venues, kitchens and drivers",
            paragraphs: [
              "If you run an event venue, promote events, cook for customers or drive in Wa or the Upper West Region, tell us about your business. Approved partners get a console to publish listings, set prices and manage orders.",
            ],
            links: [
              { href: "/for-business", label: "Partner with ScalDive" },
              { href: "/business/apply", label: "Apply now" },
            ],
          },
          {
            heading: "Privacy and legal",
            paragraphs: [
              "For data protection requests, account deletion or legal notices, use the contact details above and mention the relevant policy so the request reaches the right person.",
              `Operator: ${operator.legalName}, ${operator.address}.`,
            ],
            links: [
              { href: "/privacy", label: "Privacy Policy" },
              { href: "/terms", label: "Terms of Use" },
              { href: "/data-safety", label: "Data Safety" },
            ],
          },
        ]}
      />
    </>
  );
}
