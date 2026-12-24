import type { Metadata } from "next";

import { SignInPrompt } from "@/components/flash/SignInPrompt";
import { ParcelScreen } from "@/components/parcel/ParcelScreen";
import { JsonLd } from "@/components/seo/JsonLd";
import { publicReads } from "@/lib/flash/public-reads";
import { pageSeo } from "@/lib/seo";
import { breadcrumbNode, serviceNode } from "@/lib/structured-data";

export const metadata: Metadata = pageSeo({
  title: "Send a Parcel in Ghana — Documents, Electronics & Groceries",
  description:
    "Send a parcel in Ghana with ScalDive. Book a courier for documents, electronics, clothes or groceries, see the fare before you confirm and track the delivery.",
  path: "/parcel",
  keywords: [
    "parcel delivery Ghana",
    "courier Ghana",
    "send a parcel Ghana",
    "delivery service Ghana",
    "parcel delivery Accra",
    "parcel delivery Wa",
  ],
});

export default async function ParcelPage() {
  const user = await publicReads.currentUser();

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            serviceNode({
              name: "ScalDive parcel delivery",
              description:
                "Send documents, electronics, clothes, groceries and small packages across Ghana with ScalDive.",
              path: "/parcel",
              serviceType: "Parcel delivery",
            }),
            breadcrumbNode([
              { name: "ScalDive", path: "/" },
              { name: "Parcel", path: "/parcel" },
            ]),
          ],
        }}
      />
      {user ? (
        <ParcelScreen user={user} />
      ) : (
        <SignInPrompt
          title="Sign in to send a parcel"
          body="Sign in to save a courier booking and track it all the way to the recipient."
        />
      )}
    </>
  );
}
