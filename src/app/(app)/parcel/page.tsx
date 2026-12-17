import type { Metadata } from "next";
import Link from "next/link";

import { SignInPrompt } from "@/components/flash/SignInPrompt";
import { ParcelScreen } from "@/components/parcel/ParcelScreen";
import { JsonLd } from "@/components/seo/JsonLd";
import { publicReads } from "@/lib/flash/public-reads";
import { pageSeo } from "@/lib/seo";
import { breadcrumbNode, serviceNode } from "@/lib/structured-data";

export const metadata: Metadata = pageSeo({
  title: "Send a Parcel in Wa & Accra — Documents, Electronics & Groceries",
  description:
    "Send a parcel in Wa and Accra with ScalDive. Book a courier for documents, electronics, clothes or groceries, see the fare before you confirm and track the delivery.",
  path: "/parcel",
  keywords: [
    "parcel delivery Wa",
    "parcel delivery Accra",
    "courier Wa",
    "courier Accra",
    "send a parcel Ghana",
    "delivery service Accra",
    "delivery service Wa",
    "send documents Accra",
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
                "Send documents, electronics, clothes, groceries and small packages across Wa and Accra with ScalDive.",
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
      <section className="mx-auto max-w-[680px] px-5 pb-8 pt-2">
        <h2 className="text-[18px] font-bold leading-tight tracking-[-0.02em] text-ink">
          Send a parcel in Wa and Accra
        </h2>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">
          ScalDive is built in Wa and Wa leads the roadmap. Choose the parcel type, describe what
          is inside, set the pickup and drop-off, see the fare in Ghana cedis and track the
          delivery to the recipient.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href="/parcel-delivery-wa"
            className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-3.5 text-[12px] font-semibold text-brand-ink"
          >
            Parcel delivery in Wa
          </Link>
          <Link
            href="/wa"
            className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-3.5 text-[12px] font-semibold text-brand-ink"
          >
            ScalDive in Wa
          </Link>
          <Link
            href="/ride"
            className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-3.5 text-[12px] font-semibold text-brand-ink"
          >
            Book a ride
          </Link>
        </div>
      </section>
    </>
  );
}
