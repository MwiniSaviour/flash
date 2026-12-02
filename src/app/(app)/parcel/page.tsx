import type { Metadata } from "next";

import { pageSeo } from "@/lib/seo";

import { ParcelScreen } from "@/components/parcel/ParcelScreen";
import { SignInPrompt } from "@/components/flash/SignInPrompt";
import { publicReads } from "@/lib/flash/public-reads";

export const metadata: Metadata = {
  ...pageSeo({
    title: "Send a parcel",
    description: "Send documents, electronics, clothes and groceries across Accra with ScalDive.",
    path: "/parcel",
  }),
};

export default async function ParcelPage() {
  const user = await publicReads.currentUser();

  if (!user) {
    return (
      <SignInPrompt
        title="Sign in to send a parcel"
        body="Sign in to save a courier booking and track it all the way to the recipient."
      />
    );
  }

  return <ParcelScreen user={user} />;
}
