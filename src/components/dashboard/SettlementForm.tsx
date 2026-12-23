"use client";

import { useEffect, useState, useTransition, type FormEvent } from "react";

import { Icon } from "@/components/flash/Icon";
import { useToast } from "@/components/flash/ToastProvider";
import {
  getSettlementBanks,
  saveSettlementDetails,
} from "@/lib/flash/business-actions";
import type { ConsoleKind } from "@/lib/flash/console";
import type { SettlementSummary, SettlementType } from "@/lib/flash/types";

type Provider = { code: string; name: string };

function typeLabel(type: SettlementType | null): string {
  return type === "nuban" ? "Bank account" : "Mobile Money";
}

/** Where Paystack sends this business's money after a fulfilled sale. */
export function SettlementForm({
  businessId,
  kind,
  settlement,
}: {
  businessId: string;
  kind: ConsoleKind;
  settlement: SettlementSummary;
}) {
  const [momo, setMomo] = useState<Provider[]>([]);
  const [banks, setBanks] = useState<Provider[]>([]);
  const [summary, setSummary] = useState(settlement);
  const [editing, setEditing] = useState(!settlement.configured);
  const [type, setType] = useState<SettlementType>(settlement.type ?? "mobile_money");
  const [code, setCode] = useState(settlement.bankCode);
  const [account, setAccount] = useState("");
  const [name, setName] = useState("");
  const [isPending, startTransition] = useTransition();
  const notify = useToast();

  useEffect(() => {
    let active = true;
    getSettlementBanks()
      .then((result) => {
        if (!active) return;
        setMomo(result.momo);
        setBanks(result.banks);
      })
      .catch(() => {
        if (active) notify("We could not load the payment providers.");
      });
    return () => {
      active = false;
    };
  }, [notify]);

  const providers = type === "mobile_money" ? momo : banks;
  const options =
    code && !providers.some((provider) => provider.code === code)
      ? [{ code, name: code }, ...providers]
      : providers;
  const digits = account.replace(/\D/g, "");
  const canSave = Boolean(code) && digits.length >= 9 && digits.length <= 15 && Boolean(name.trim());

  const savedProviders = summary.type === "nuban" ? banks : momo;
  const savedProvider =
    savedProviders.find((provider) => provider.code === summary.bankCode)?.name ?? summary.bankCode;

  function startEditing() {
    setType(summary.type ?? "mobile_money");
    setCode(summary.bankCode);
    setAccount("");
    setName("");
    setEditing(true);
  }

  function cancelEditing() {
    setAccount("");
    setName("");
    setEditing(false);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSave) return;
    startTransition(async () => {
      const result = await saveSettlementDetails({
        kind,
        businessId,
        bankCode: code,
        accountNumber: account,
        type,
        accountName: name,
      });
      if (!result.ok) {
        notify(result.error);
        return;
      }
      setSummary(result.data.settlement);
      setType(result.data.settlement.type ?? type);
      setCode(result.data.settlement.bankCode);
      setAccount("");
      setName("");
      setEditing(!result.data.settlement.configured);
    });
  }

  return (
    <section className="rounded-[16px] border border-line/90 bg-surface p-4">
      <h2 className="text-[15px] font-bold text-ink">How you get paid</h2>
      <p className="mt-1 text-[12.5px] leading-relaxed text-muted">
        Customers pay ScalDive securely. We send your share to this account after the sale is
        fulfilled. Register a Mobile Money number or a bank account.
      </p>

      {editing ? (
        <form className="mt-4 space-y-3" onSubmit={save}>
          <div className="flex gap-2">
            {(["mobile_money", "nuban"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={type === option}
                onClick={() => {
                  setType(option);
                  setCode("");
                }}
                className={`h-11 flex-1 rounded-[10px] border px-3 text-[12.5px] font-semibold ${
                  type === option
                    ? "border-brand bg-brand-soft text-brand-ink"
                    : "border-line text-muted"
                }`}
              >
                {typeLabel(option)}
              </button>
            ))}
          </div>

          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-muted">Provider</span>
            <select
              value={code}
              onChange={(event) => setCode(event.target.value)}
              className="h-11 w-full rounded-[11px] border border-line bg-surface px-3 text-[13.5px] text-ink"
            >
              <option value="">Choose a provider</option>
              {options.map((provider) => (
                <option key={provider.code} value={provider.code}>
                  {provider.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-muted">Account number</span>
            <input
              value={account}
              onChange={(event) => setAccount(event.target.value)}
              inputMode="numeric"
              placeholder="0551234987"
              className="h-11 w-full rounded-[11px] border border-line bg-surface px-3 text-[13.5px] text-ink"
            />
          </label>

          <label className="block">
            <span className="mb-1 block text-[12px] font-semibold text-muted">
              Name on the account
            </span>
            <input
              data-field="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Your business name"
              className="h-11 w-full rounded-[11px] border border-line bg-surface px-3 text-[13.5px] text-ink"
            />
          </label>

          <button
            type="submit"
            disabled={isPending || !canSave}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-[12px] bg-brand-solid text-[14px] font-bold text-white disabled:opacity-60"
          >
            <Icon name="banknote" size={16} />
            {isPending ? "Verifying…" : "Save payment details"}
          </button>
          {summary.configured ? (
            <button
              type="button"
              onClick={cancelEditing}
              disabled={isPending}
              className="h-10 w-full rounded-[10px] text-[12.5px] font-semibold text-muted disabled:opacity-60"
            >
              Cancel
            </button>
          ) : null}
        </form>
      ) : (
        <div className="mt-4">
          <div className="rounded-[12px] border border-line bg-surface-2/60 p-4">
            <div className="flex items-start justify-between gap-3">
              <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-muted">
                Payout account saved
              </p>
              {summary.verified ? (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-success-soft px-2.5 py-1 text-[11.5px] font-semibold text-success-ink">
                  <Icon name="check-circle" size={13} />
                  Verified
                </span>
              ) : null}
            </div>
            <dl className="mt-3 space-y-2.5">
              <div>
                <dt className="text-[11.5px] font-semibold text-muted">Provider</dt>
                <dd className="text-[13.5px] font-semibold text-ink">
                  {savedProvider || "Provider"}
                </dd>
              </div>
              <div>
                <dt className="text-[11.5px] font-semibold text-muted">Account type</dt>
                <dd className="text-[13.5px] font-semibold text-ink">
                  {typeLabel(summary.type)}
                </dd>
              </div>
              <div>
                <dt className="text-[11.5px] font-semibold text-muted">Account number</dt>
                <dd className="text-[13.5px] font-semibold text-ink">
                  •••• {summary.accountLast4}
                </dd>
              </div>
            </dl>
          </div>
          <button
            type="button"
            onClick={startEditing}
            className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-[12px] border border-line text-[13px] font-semibold text-ink transition active:bg-surface-2"
          >
            Change payout details
          </button>
        </div>
      )}
    </section>
  );
}
