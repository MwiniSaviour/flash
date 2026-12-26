import type { Metadata } from "next";

import { SignInPrompt } from "@/components/flash/SignInPrompt";
import { RideScreen } from "@/components/ride/RideScreen";
import { JsonLd } from "@/components/seo/JsonLd";
import { publicReads } from "@/lib/flash/public-reads";
import { pageSeo } from "@/lib/seo";
import { breadcrumbNode, serviceNode } from "@/lib/structured-data";

export const metadata: Metadata = pageSeo({
  title: "Book a Ride in Ghana — Keke, Taxi, Minibus & Bus Fares",
  description:
    "Book a ride in Ghana with ScalDive. See the fare before you confirm, choose a keke, taxi, minibus or bus, and keep saved places in one app.",
  path: "/ride",
  keywords: [
    "book a ride Ghana",
    "taxi Ghana",
    "keke Ghana",
    "minibus Ghana",
    "bus Ghana",
    "ride hailing Ghana",
  ],
});

export default async function RidePage() {
  const [rideSuggestions, user, deliveries] = await Promise.all([
    publicReads.rideSuggestions(),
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
                "Book a keke, taxi, minibus or bus in Ghana with upfront fares on ScalDive.",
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
        <RideScreen activeRide={activeRide} user={user} suggestedDestinations={rideSuggestions} />
      ) : (
        <SignInPrompt
          title="Sign in to book a ride"
          body="Your rider needs your contact and pickup details. Sign in to see fares and saved places."
        />
      )}
    </>
  );
}
