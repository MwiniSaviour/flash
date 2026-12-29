"use client";

import { useState, useTransition } from "react";

import { Icon, type IconName } from "@/components/flash/Icon";
import { useToast } from "@/components/flash/ToastProvider";
import { StatusBadge, type StatusTone } from "@/components/flash/ui";
import {
  getSellerWithdrawal,
  withdrawSellerBalance,
  type SellerPayoutEntry,
  type SellerWithdrawal,
} from "@/lib/flash/business-actions";
import type { ConsoleKind } from "@/lib/flash/console";
import { cedis } from "@/lib/flash/format";

const HISTORY_STATUS: Record<
  SellerPayoutEntry["status"],
  { label: string; tone: StatusTone; icon: IconName }
> = {
  pending: { label: "Ready", tone: "brand", icon: "clock" },
  processing: { label: "In transit", tone: "warning", icon: "timer" },
  paid: { label: "Paid", tone: "success", icon: "check-circle" },
  failed: { label: "Retry needed", tone: "danger", icon: "info" },
};

/** The seller's withdrawable balance, withdrawal action and payout history. */
export function SellerWithdrawals({
  businessId,
  kind,
  initial,
}: {
  businessId: string;
  kind: ConsoleKind;
  initial: SellerWithdrawal;
}) {
  const [summary, setSummary] = useState(initial);
  const [isPending, startTransition] = useTransition();
  const notify = useToast();

  function refresh() {
    startTransition(async () => {
      const result = await getSellerWithdrawal({ kind, businessId });
      if (!result.ok) {
        notify(result.error);
        return;
      }
      setSummary(result.data);
    });
  }

  function withdraw() {
    startTransition(async () => {
      const result = await withdrawSellerBalance({
        kind,
        businessId,
        expectedAmountPesewas: summary.availablePesewas,
      });
      if (!result.ok) {
        notify(result.error);
        return;
      }
      notify(`Sent ${cedis(result.data.amountPesewas / 100)} to your payout account.`);
      refresh();
    });
  }

  const canWithdraw = summary.ready && summary.availablePesewas >= 100 && !isPending;

  return (
    <section className="rounded-[16px] border border-line/90 bg-surface p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-bold text-ink">Your balance</h2>
          <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
            Money from fulfilled sales is ready to withdraw once your payout account is verified.
          </p>
        </div>
        <Icon name="wallet" size={20} className="shrink-0 text-brand-ink" />
      </div>

      <div className="mt-4 rounded-[12px] bg-brand-soft/50 p-4">
        <p className="text-[11.5px] font-semibold uppercase tracking-[0.08em] text-muted">
          Available to withdraw
        </p>
        <p className="mt-1 text-[26px] font-bold tracking-[-0.02em] text-ink">
          {cedis(summary.availablePesewas / 100)}
        </p>
        <div className="mt-2 flex flex-wrap gap-3 text-[12px] text-muted">
          <span>{cedis(summary.processingPesewas / 100)} in transit</span>
          <span>{cedis(summary.paidPesewas / 100)} paid out</span>
        </div>
      </div>

      {!summary.ready ? (
        <p className="mt-3 flex items-start gap-2 rounded-[12px] bg-warning-soft px-3 py-2.5 text-[12.5px] leading-snug text-warning">
          <Icon name="info" size={15} className="mt-px shrink-0" />
          Save and verify your payout account below before you can withdraw.
        </p>
      ) : null}

      <button
        type="button"
        data-field="withdraw"
        onClick={withdraw}
        disabled={!canWithdraw}
        className="mt-3 flex h-[46px] w-full items-center justify-center gap-2 rounded-[12px] bg-brand-solid text-[14px] font-bold text-white shadow-brand transition hover:bg-brand-solid-hover active:bg-brand-solid-pressed disabled:opacity-60"
      >
        <Icon name="banknote" size={17} />
        {isPending
          ? "Working…"
          : summary.availablePesewas >= 100
            ? `Withdraw ${cedis(summary.availablePesewas / 100)}`
            : "Nothing to withdraw yet"}
      </button>

      {summary.recent.length > 0 ? (
        <div className="mt-5">
          <h3 className="text-[13px] font-bold text-ink">Recent withdrawals</h3>
          <ul className="mt-2.5 divide-y divide-line/80">
            {summary.recent.map((entry) => {
              const status = HISTORY_STATUS[entry.status] ?? HISTORY_STATUS.pending;
              return (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-3 py-2.5 text-[13px]"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">
                      {cedis(entry.amountPesewas / 100)}
                    </p>
                    <p className="truncate text-[11.5px] text-muted">
                      {new Date(entry.createdAt).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                      })}
                      {entry.reason && entry.status === "failed" ? ` · ${entry.reason}` : ""}
                    </p>
                  </div>
                  <StatusBadge tone={status.tone} icon={status.icon}>
                    {status.label}
                  </StatusBadge>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
