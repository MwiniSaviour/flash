import type { Metadata } from "next";

import { pageSeo } from "@/lib/seo";

import { SignInPrompt } from "@/components/flash/SignInPrompt";
import { RideScreen } from "@/components/ride/RideScreen";
import { publicReads } from "@/lib/flash/public-reads";

export const metadata: Metadata = {
  ...pageSeo({
    title: "Ride",
    description: "Book a keke, taxi, trotro or private ride across Accra with ScalDive.",
    path: "/ride",
  }),
};

export default async function RidePage() {
  const [savedPlaces, user, deliveries] = await Promise.all([
    publicReads.savedPlaces(),
    publicReads.currentUser(),
    publicReads.deliveries(),
  ]);

  if (!user) {
    return (
      <SignInPrompt
        title="Sign in to book a ride"
        body="Your rider needs your contact and pickup details. Sign in to see fares and saved places."
      />
    );
  }

  const activeRide = deliveries.find((delivery) => delivery.kind === "ride");

  return <RideScreen activeRide={activeRide} user={user} savedPlaces={savedPlaces} />;
}
