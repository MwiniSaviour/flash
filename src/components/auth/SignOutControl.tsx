"use client";

import { SignOutButton } from "@clerk/nextjs";

import { useSession } from "@/lib/auth/session";

/**
 * Clerk's sign-out button only when Clerk is mounted. Keyless demo mode has no
 * provider (and no session to end), so it shows a quiet disabled control.
 */
export function SignOutControl() {
  const { demo, loading } = useSession();

  // Never mount Clerk's component until its provider has finished loading.
  // Rendering it earlier is what throws "SignOutButton can only be used
  // within the <ClerkProvider>" during a slow startup.
  if (demo || loading) {
    return (
      <button
        type="button"
        disabled
        title={demo ? "Demo mode" : "Loading"}
        className="w-full cursor-not-allowed px-3 py-2 text-left text-[13.5px] font-semibold text-muted-soft"
      >
        Sign out
      </button>
    );
  }

  return (
    <div className="px-3 py-2">
      <SignOutButton>Sign out</SignOutButton>
    </div>
  );
}
