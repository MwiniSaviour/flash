import type { Metadata } from "next";
import Link from "next/link";

import { SignInPrompt } from "@/components/flash/SignInPrompt";
import { RideScreen } from "@/components/ride/RideScreen";
import { JsonLd } from "@/components/seo/JsonLd";
import { publicReads } from "@/lib/flash/public-reads";
import { pageSeo } from "@/lib/seo";
import { breadcrumbNode, serviceNode } from "@/lib/structured-data";

export const metadata: Metadata = pageSeo({
  title: "Book a Ride in Wa & Accra — Taxi, Keke & Trotro Fares",
  description:
    "Book a ride in Wa and Accra with ScalDive. See the fare before you confirm, choose a taxi, keke, trotro or private car, and keep saved places in one app.",
  path: "/ride",
  keywords: [
    "book a ride Wa",
    "book a ride Accra",
    "taxi Wa",
    "taxi Accra",
    "keke Wa",
    "trotro Accra",
    "ride hailing Ghana",
    "private hire Ghana",
  ],
});

export default async function RidePage() {
  const [savedPlaces, user, deliveries] = await Promise.all([
    publicReads.savedPlaces(),
    publicReads.currentUser(),
    publicReads.deliveries(),
  ]);

  const activeRide = deliveries.find((delivery) => delivery.kind === "ride");

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            serviceNode({
              name: "ScalDive rides",
              description:
                "Book a taxi, keke, trotro or private ride in Wa and Accra with upfront fares on ScalDive.",
              path: "/ride",
              serviceType: "Ride-hailing",
            }),
            breadcrumbNode([
              { name: "ScalDive", path: "/" },
              { name: "Ride", path: "/ride" },
            ]),
          ],
        }}
      />
      {user ? (
        <RideScreen activeRide={activeRide} user={user} savedPlaces={savedPlaces} />
      ) : (
        <SignInPrompt
          title="Sign in to book a ride"
          body="Your rider needs your contact and pickup details. Sign in to see fares and saved places."
        />
      )}
      <section className="mx-auto max-w-[680px] px-5 pb-8 pt-2">
        <h2 className="text-[18px] font-bold leading-tight tracking-[-0.02em] text-ink">
          Book a ride in Wa and Accra
        </h2>
        <p className="mt-2 text-[13px] leading-relaxed text-muted">
          ScalDive is built in Wa and Wa leads the roadmap. Enter your pickup and destination,
          compare ride classes with seats, wait time and fare in Ghana cedis, and confirm before
          you travel.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link
            href="/ride-hailing-wa"
            className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-3.5 text-[12px] font-semibold text-brand-ink"
          >
            Rides in Wa
          </Link>
          <Link
            href="/wa"
            className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-3.5 text-[12px] font-semibold text-brand-ink"
          >
            ScalDive in Wa
          </Link>
          <Link
            href="/parcel"
            className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-3.5 text-[12px] font-semibold text-brand-ink"
          >
            Send a parcel
          </Link>
        </div>
      </section>
    </>
  );
}
