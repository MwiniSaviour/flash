import type { Metadata } from "next";

import { SignInPrompt } from "@/components/flash/SignInPrompt";
import { TrackingScreen } from "@/components/track/TrackingScreen";
import { publicReads } from "@/lib/flash/public-reads";

export const metadata: Metadata = {
  title: "Track",
  description: "Follow your orders, parcels and rides until they arrive.",
};

export default async function TrackPage() {
  const user = await publicReads.currentUser();

  if (!user) {
    return (
      <SignInPrompt
        title="Sign in to track a delivery"
        body="Sign in to follow your orders, parcels and rides until they arrive."
      />
    );
  }

  const [deliveries, past] = await Promise.all([
    publicReads.deliveries(),
    publicReads.pastDeliveries(),
  ]);

  return <TrackingScreen deliveries={deliveries} past={past} user={user} />;
}
