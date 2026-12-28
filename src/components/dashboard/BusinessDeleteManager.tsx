"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { Icon } from "@/components/flash/Icon";
import { Sheet } from "@/components/flash/Sheet";
import { EmptyState } from "@/components/flash/ui";
import { useToast } from "@/components/flash/ToastProvider";
import { archiveBusinesses } from "@/lib/flash/business-actions";
import { CONSOLE_APPLY_HREF } from "@/lib/flash/console";
import type { Business } from "@/lib/flash/types";

import { ConsoleHeader } from "./ConsoleHeader";

const COUNTDOWN_SECONDS = 30;

const KIND_LABEL: Record<Business["kind"], string> = {
  restaurant: "Kitchen",
  events: "Events",
  driver: "Driver",
};

const STATUS_LABEL: Record<Business["status"], string> = {
  approved: "Approved",
  pending: "Under review",
  declined: "Not approved",
};

type DeleteTarget = {
  ids: string[];
  name: string;
};

export function BusinessDeleteManager({ businesses }: { businesses: Business[] }) {
  const router = useRouter();
  const notify = useToast();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const submittingRef = useRef(false);
  const [target, setTarget] = useState<DeleteTarget | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(COUNTDOWN_SECONDS);
  const [expired, setExpired] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!target || expired) return;
    const timer = setTimeout(() => {
      if (secondsLeft <= 1) {
        setSecondsLeft(0);
        setExpired(true);
      } else {
        setSecondsLeft(secondsLeft - 1);
      }
    }, 1000);
    return () => clearTimeout(timer);
  }, [target, expired, secondsLeft]);

  function openDelete(ids: string[], name: string) {
    setSecondsLeft(COUNTDOWN_SECONDS);
    setExpired(false);
    setTarget({ ids, name });
  }

  function closeDialog() {
    if (submittingRef.current) return;
    setTarget(null);
  }

  async function confirmDelete() {
    if (!target || expired || submittingRef.current) return;
    submittingRef.current = true;
    setPending(true);
    try {
      const result = await archiveBusinesses({
        businessIds: target.ids,
        confirm: true,
      });
      if (!result.ok) {
        notify(result.error);
        return;
      }
      setTarget(null);
      notify("Business deleted. Its history is kept.");
      router.push(result.data.remaining === 0 ? CONSOLE_APPLY_HREF : "/dashboard/businesses");
      router.refresh();
    } finally {
      submittingRef.current = false;
      setPending(false);
    }
  }

  const allIds = businesses.map((business) => business.id);

  return (
    <div className="pb-8">
      <ConsoleHeader
        title="Your businesses"
        description="Delete a business to remove it from ScalDive. Orders, tickets, payouts and history stay on file."
      />

      {businesses.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            message="You do not have an active business yet. Apply to run a kitchen or promote events on ScalDive."
            action="Apply to run a business"
            href={CONSOLE_APPLY_HREF}
          />
        </div>
      ) : (
        <>
          <ul className="mt-5 space-y-2.5">
            {businesses.map((business) => (
              <li
                key={business.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-[16px] border border-line/90 bg-surface p-3.5"
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14.5px] font-bold tracking-[-0.01em] text-ink">
                    {business.name}
                  </span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12.5px] text-muted">
                    <span>{KIND_LABEL[business.kind]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{business.neighbourhood || business.city || "No location yet"}</span>
                    <span aria-hidden="true">·</span>
                    <span>{STATUS_LABEL[business.status]}</span>
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => openDelete([business.id], business.name)}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-3.5 text-[12.5px] font-bold text-danger transition hover:border-danger/40 hover:bg-danger-soft"
                >
                  <Icon name="trash" size={15} />
                  Delete
                </button>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() => openDelete(allIds, "all your businesses")}
            className="mt-5 inline-flex h-11 items-center gap-2 rounded-full bg-danger px-4 text-[13px] font-bold text-white transition hover:opacity-90 active:scale-[0.99]"
          >
            <Icon name="trash" size={16} />
            Delete all businesses
          </button>
        </>
      )}

      {target ? (
        <Sheet
          title={`Delete ${target.name}?`}
          onClose={closeDialog}
          initialFocusRef={cancelRef}
          footer={
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                ref={cancelRef}
                type="button"
                onClick={closeDialog}
                disabled={pending}
                className="inline-flex h-11 items-center justify-center rounded-full border border-line bg-surface px-5 text-[13px] font-bold text-ink transition hover:border-line-strong disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={pending || expired}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-danger px-5 text-[13px] font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Icon name="trash" size={15} />
                {pending ? "Deleting…" : "Delete business"}
              </button>
            </div>
          }
        >
          <p className="text-[13.5px] leading-relaxed text-ink">
            This removes {target.ids.length === 1 ? "the business" : "these businesses"} from
            discovery and your consoles. Events will be closed. Orders, tickets, payouts and
            history are kept.
          </p>
          <p
            role="status"
            className={`mt-3 text-[13px] font-semibold ${
              expired ? "text-danger" : "text-muted"
            }`}
          >
            {expired
              ? "This confirmation expired. Close this dialog and open it again to delete."
              : `This window closes in ${secondsLeft} seconds.`}
          </p>
        </Sheet>
      ) : null}
    </div>
  );
}
