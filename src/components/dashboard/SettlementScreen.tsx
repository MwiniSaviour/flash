import { notFound } from "next/navigation";

import { ConsoleHeader } from "@/components/dashboard/ConsoleHeader";
import { SettlementForm } from "@/components/dashboard/SettlementForm";
import type { ConsoleKind } from "@/lib/flash/console";
import { getOwnedBusiness } from "@/lib/flash/repository";

/** The payout settings screen shared by kitchen and events consoles. */
export async function SettlementScreen({
  kind,
  businessId,
}: {
  kind: ConsoleKind;
  businessId: string;
}) {
  const business = await getOwnedBusiness(businessId, kind);
  if (!business) notFound();

  return (
    <>
      <ConsoleHeader
        title="Payments"
        description="The account ScalDive pays your share into after a sale."
      />
      <div className="mt-5 max-w-[520px]">
        <SettlementForm
          businessId={business.id}
          kind={kind}
          settlement={business.settlement}
        />
      </div>
    </>
  );
}
