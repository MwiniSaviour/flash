import type { Metadata } from "next";

import { pageSeo } from "@/lib/seo";

import { ParcelScreen } from "@/components/parcel/ParcelScreen";
import { getCurrentUser } from "@/lib/flash/repository";

export const metadata: Metadata = {
  ...pageSeo({
    title: "Send a parcel",
    description: "Send documents, electronics, clothes and groceries across Accra with ScalDive.",
    path: "/parcel",
  }),
};

export default async function ParcelPage() {
  const user = await getCurrentUser();

  return <ParcelScreen user={user} />;
}
