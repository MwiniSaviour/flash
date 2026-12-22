"use client";

import { useState, useTransition } from "react";

import { Icon } from "@/components/flash/Icon";
import { useToast } from "@/components/flash/ToastProvider";
import { payCommission } from "@/lib/flash/business-actions";
import { cedis } from "@/lib/flash/format";

/** Outstanding commission with a Paystack link to settle it. */
export function CommissionDue({
  businessId,
  charges,
}: {
  businessId: string;
  charges: { id: string; amountPesewas: number; label: string }[];
}) {
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const notify = useToast();

  const total = charges.reduce((sum, charge) => sum + charge.amountPesewas, 0);

  function pay(chargeId: string) {
    setPendingId(chargeId);
    startTransition(async () => {
      const result = await payCommission({ paymentId: chargeId, businessId });
      setPendingId(null);
      if (!result.ok) {
        notify(result.error);
        return;
      }
      if (result.data.checkoutUrl) window.location.href = result.data.checkoutUrl;
    });
  }

  if (charges.length === 0) return null;

  return (
    <section className="mt-5 rounded-[16px] border border-line/90 bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-bold text-ink">Commission due</h2>
          <p className="mt-0.5 text-[12px] text-muted">
            Free-event attendee fees for confirmed guests
          </p>
        </div>
        <p className="text-[20px] font-bold tracking-[-0.02em] text-ink">
          {cedis(Math.round(total / 100))}
        </p>
      </div>

      <ul className="mt-3 space-y-2 border-t border-line/70 pt-3">
        {charges.map((charge) => (
          <li key={charge.id} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
            <span className="min-w-0 text-[12.5px] leading-snug text-muted sm:truncate">
              {charge.label}
            </span>
            <button
              type="button"
              onClick={() => pay(charge.id)}
              disabled={isPending}
              className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-1.5 rounded-[10px] bg-brand-solid px-3 text-[12.5px] font-bold text-white disabled:opacity-60 sm:h-9 sm:w-auto"
            >
              <Icon name="arrow-right" size={14} />
              {pendingId === charge.id ? "Opening…" : "Pay commission"}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
