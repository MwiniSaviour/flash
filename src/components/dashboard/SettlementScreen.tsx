import { notFound } from "next/navigation";

import { ConsoleHeader } from "@/components/dashboard/ConsoleHeader";
import { SellerWithdrawals } from "@/components/dashboard/SellerWithdrawals";
import { SettlementForm } from "@/components/dashboard/SettlementForm";
import { getSellerWithdrawal } from "@/lib/flash/business-actions";
import type { ConsoleKind } from "@/lib/flash/console";
import { getOwnedBusiness } from "@/lib/flash/repository";

/** The payout settings and withdrawal screen shared by kitchen and events consoles. */
export async function SettlementScreen({
  kind,
  businessId,
}: {
  kind: ConsoleKind;
  businessId: string;
}) {
  const business = await getOwnedBusiness(businessId, kind);
  if (!business) notFound();
  const withdrawal = await getSellerWithdrawal({ kind, businessId });

  return (
    <>
      <ConsoleHeader
        title="Payments"
        description="Withdraw your available balance and manage the account ScalDive pays into."
      />
      <div className="mt-5 space-y-4 max-w-[520px]">
        {withdrawal.ok ? (
          <SellerWithdrawals
            businessId={business.id}
            kind={kind}
            initial={withdrawal.data}
          />
        ) : (
          <p className="rounded-[16px] border border-line/90 bg-surface p-4 text-[13px] text-muted">
            We could not load your payout balance. Try again in a moment.
          </p>
        )}
        <SettlementForm
          businessId={business.id}
          kind={kind}
          settlement={business.settlement}
        />
      </div>
    </>
  );
}
