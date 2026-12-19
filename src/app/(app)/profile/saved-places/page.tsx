import type { Metadata } from "next";

import { ProfilePageHeader } from "@/components/dashboard/ProfilePageHeader";
import { SavedPlacesManager } from "@/components/dashboard/SavedPlacesManager";
import { SignInPrompt } from "@/components/flash/SignInPrompt";
import { publicReads } from "@/lib/flash/public-reads";
import { getProfileSavedPlaces } from "@/lib/flash/profile-reads";

export const metadata: Metadata = { title: "Saved places" };

export default async function SavedPlacesPage() {
  if (!(await publicReads.currentUser())) {
    return (
      <SignInPrompt
        title="Sign in to save places"
        body="Your shortcuts are stored on your account and used at booking time."
      />
    );
  }

  const places = await getProfileSavedPlaces();

  return (
    <>
      <ProfilePageHeader
        title="Saved places"
        subtitle="The shortcuts you use when booking a ride."
      />
      <SavedPlacesManager initial={places} />
    </>
  );
}
