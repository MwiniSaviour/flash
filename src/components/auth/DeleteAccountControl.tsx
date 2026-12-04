"use client";

import { useClerk } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Icon } from "@/components/flash/Icon";
import { useToast } from "@/components/flash/ToastProvider";
import { useSession } from "@/lib/auth/session";
import { deleteMyAccount } from "@/lib/flash/profile-actions";

function DeleteAccountButton() {
  const { signOut } = useClerk();
  const router = useRouter();
  const notify = useToast();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function remove() {
    setBusy(true);
    const result = await deleteMyAccount();
    if (!result.ok) {
      notify(result.error);
      setBusy(false);
      return;
    }
    await signOut();
    router.replace("/");
  }

  return (
    <div className="px-3 py-2">
      <div className="flex items-center gap-3">
        <Icon name="user" size={18} className="shrink-0 text-danger" />
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-semibold text-danger-ink">Delete account</p>
          <p className="mt-0.5 text-[11.5px] leading-snug text-muted">
            Removes your profile and the records linked to it.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirming(true)}
          disabled={busy}
          className="rounded-[10px] border border-danger/30 px-3 py-2 text-[12px] font-bold text-danger-ink transition active:scale-95 disabled:opacity-60"
        >
          Delete
        </button>
      </div>
      {confirming ? (
        <div className="mt-3 rounded-[10px] bg-danger-soft p-3">
          <p className="text-[12px] leading-snug text-danger-ink">
            This cannot be undone. Completed payment records held by our provider are not affected.
          </p>
          <div className="mt-2.5 flex gap-2">
            <button
              type="button"
              onClick={remove}
              disabled={busy}
              className="rounded-[9px] bg-danger px-3 py-2 text-[12px] font-bold text-white disabled:opacity-60"
            >
              {busy ? "Deleting…" : "Yes, delete it"}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="rounded-[9px] border border-line bg-surface px-3 py-2 text-[12px] font-semibold text-ink"
            >
              Keep account
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Play requires in-app account deletion wherever an account can be created. */
export function DeleteAccountControl() {
  const { demo, loading } = useSession();
  // The button calls useClerk(); it must not mount before Clerk resolves.
  if (demo || loading) return null;
  return <DeleteAccountButton />;
}
