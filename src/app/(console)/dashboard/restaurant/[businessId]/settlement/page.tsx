import type { Metadata } from "next";

import { SettlementScreen } from "@/components/dashboard/SettlementScreen";

export const metadata: Metadata = { title: "Payments" };

export default async function SettlementPage({
  params,
}: {
  params: Promise<{ businessId: string }>;
}) {
  const { businessId } = await params;
  return <SettlementScreen kind="restaurant" businessId={businessId} />;
}
