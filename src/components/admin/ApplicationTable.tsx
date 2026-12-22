"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { Icon, type IconName } from "@/components/flash/Icon";
import { useToast } from "@/components/flash/ToastProvider";
import { decideApplication } from "@/lib/admin/actions";
import type { AdminApplication } from "@/lib/flash/admin-repository";

const KIND_LABEL: Record<string, string> = {
  restaurant: "Kitchen",
  events: "Events",
  driver: "Driver",
};

const STATUS_META: Record<string, { label: string; icon: IconName; className: string }> = {
  pending: {
    label: "Under review",
    icon: "clock",
    className: "bg-warning-soft text-warning",
  },
  approved: {
    label: "Approved",
    icon: "check-circle",
    className: "bg-success-soft text-success-ink",
  },
  declined: {
    label: "Not approved",
    icon: "info",
    className: "bg-danger-soft text-danger",
  },
};

const STATUS_RANK: Record<string, number> = { pending: 0, approved: 1, declined: 2 };

function statusMeta(status: string) {
  return STATUS_META[status] ?? STATUS_META.pending;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** The approval queue: pending applications first, one decision each. */
export function ApplicationTable({ rows }: { rows: AdminApplication[] }) {
  const router = useRouter();
  const notify = useToast();
  const [done, setDone] = useState<Record<string, "approved" | "declined">>({});
  const [busy, setBusy] = useState<string | null>(null);

  const sorted = useMemo(
    () =>
      [...rows].sort((a, b) => {
        const rank = (status: string) => STATUS_RANK[status] ?? 3;
        return rank(a.status) - rank(b.status) || b.createdAt.localeCompare(a.createdAt);
      }),
    [rows],
  );

  async function decide(id: string, status: "approved" | "declined") {
    setBusy(id);
    try {
      const result = await decideApplication(id, status);
      if (!result.ok) {
        notify(result.error);
        return;
      }
      setDone((current) => ({ ...current, [id]: status }));
      router.refresh();
    } catch (error) {
      console.error("[admin] application decision failed", error);
      notify("The decision could not be saved.");
    } finally {
      setBusy(null);
    }
  }

  if (sorted.length === 0) {
    return (
      <p className="rounded-[14px] border border-dashed border-line-strong bg-surface/60 p-4 text-center text-[13px] text-muted">
        No applications yet.
      </p>
    );
  }

  return (
    <div className="space-y-2.5">
      {sorted.map((row) => {
        const status: string = done[row.id] ?? row.status;
        const meta = statusMeta(status);
        const isBusy = busy === row.id;

        return (
          <article
            key={row.id}
            className="rounded-[16px] border border-line/90 bg-surface p-4 shadow-card"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-[15px] font-bold tracking-[-0.01em] text-ink">{row.name}</h2>
                <p className="mt-1 text-[12.5px] text-muted">
                  {KIND_LABEL[row.kind] ?? row.kind} · {row.neighbourhood || "No area given"}
                </p>
                <p className="mt-1 text-[12px] text-muted-soft">
                  Applied {formatDate(row.createdAt)}
                  {row.decidedAt ? ` · Decided ${formatDate(row.decidedAt)}` : ""}
                </p>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-semibold leading-none ${meta.className}`}
              >
                <Icon name={meta.icon} size={12} />
                {meta.label}
              </span>
            </div>

            {status === "pending" ? (
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => decide(row.id, "approved")}
                  className="inline-flex h-10 items-center justify-center rounded-control bg-brand-solid px-4 text-[13px] font-bold text-white transition-colors hover:bg-brand-solid-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60"
                >
                  Approve
                </button>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => decide(row.id, "declined")}
                  className="inline-flex h-10 items-center justify-center rounded-control border border-line-strong bg-surface px-4 text-[13px] font-semibold text-ink transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60"
                >
                  Decline
                </button>
              </div>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
