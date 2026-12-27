import { NextResponse } from "next/server";

import { currentUserId } from "@/lib/auth/server";
import { publicReads } from "@/lib/flash/public-reads";
import { listBookings } from "@/lib/flash/repository";
import { buildOfflineSnapshot } from "@/lib/offline/snapshot";

/**
 * The device snapshot of the signed-in customer's latest bookings.
 *
 * 401 when nobody is signed in, 503 when the ledger cannot be read — the client
 * keeps the previous snapshot rather than overwriting it with an empty one.
 */
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store, max-age=0" };

export async function GET() {
  let userId: string | null;
  try {
    userId = await currentUserId();
  } catch (error) {
    console.error("[offline] session check failed", error);
    return NextResponse.json(
      { error: "Snapshot unavailable." },
      { status: 503, headers: NO_STORE },
    );
  }

  if (!userId) {
    return NextResponse.json(
      { error: "Not signed in." },
      { status: 401, headers: NO_STORE },
    );
  }

  try {
    const [account, bookings] = await Promise.all([
      publicReads.currentUser(),
      listBookings(),
    ]);
    const snapshot = buildOfflineSnapshot(bookings, account ? { name: account.name } : null);
    return NextResponse.json(snapshot, { headers: NO_STORE });
  } catch (error) {
    console.error("[offline] snapshot unavailable", error);
    return NextResponse.json(
      { error: "Snapshot unavailable." },
      { status: 503, headers: NO_STORE },
    );
  }
}
