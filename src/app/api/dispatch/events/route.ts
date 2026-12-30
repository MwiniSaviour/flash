import { NextResponse } from "next/server";

import { canonicalState, flashStatusForEngine } from "@/lib/dispatch/status";
import { parseDispatchWebhookEvent, verifyDispatchWebhookSignature } from "@/lib/dispatch/webhook";
import { getEnv } from "@/lib/env";
import { notifyBookingUpdate, notifyCompletion } from "@/lib/notifications/service";
import { releaseDriverPayoutForDispatch } from "@/lib/payments/service";
import { createAdminClient, type AdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

/**
 * Shared dispatch webhook (engine outbox -> Flash).
 *
 * The engine is the only caller. Every request is signed with
 * FLASH_DISPATCH_WEBHOOK_SECRET over `${timestamp}.${rawBody}`. The event id is
 * recorded before any booking row is touched: a retried or overlapping
 * delivery answers 200 duplicate, and a booking that is not linked yet gets a
 * retryable 409 with the marker released.
 */

const ALLOWED_STATUSES = new Set([
  "accepted",
  "picked-up",
  "en-route",
  "arriving",
  "delivered",
  "failed",
  "returned",
]);

type RideMatch = {
  id: string;
  user_id: string;
  reference: string | null;
  number: string | null;
  status: string;
};

type ParcelMatch = {
  id: string;
  user_id: string;
  tracking_number: string | null;
  status: string;
};

type Booking = {
  kind: "ride" | "parcel";
  id: string;
  userId: string;
  reference: string;
};

function fail(status: number, error: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ ok: false, error, ...extra }, { status });
}

async function releaseMarker(client: AdminClient, eventId: string): Promise<void> {
  const { error } = await client.from("dispatch_webhook_events").delete().eq("id", eventId);
  if (error) {
    console.error("[dispatch-webhook] could not release event marker", {
      eventId,
      message: error.message,
    });
  }
}

export async function POST(request: Request) {
  const env = getEnv();
  const secret = env.flashDispatchWebhookSecret;
  if (!secret) return fail(503, "webhook not configured");

  const rawBody = new Uint8Array(await request.arrayBuffer());
  const timestamp = request.headers.get("x-flash-timestamp");
  const signature = request.headers.get("x-flash-signature");
  if (!verifyDispatchWebhookSignature({ secret, rawBody, timestamp, signature })) {
    return fail(401, "invalid signature");
  }

  let payload: unknown;
  try {
    payload = JSON.parse(new TextDecoder().decode(rawBody));
  } catch {
    return fail(400, "invalid JSON");
  }

  const event = parseDispatchWebhookEvent(payload);
  if (!event) return fail(400, "invalid payload");
  if (event.appId !== "flash") return fail(400, "unexpected app");
  if (!ALLOWED_STATUSES.has(canonicalState(event.status))) return fail(400, "unknown status");

  const client = createAdminClient();
  if (!client) return fail(503, "database unavailable");

  const { error: markerError } = await client.from("dispatch_webhook_events").insert({
    id: event.eventId,
    app_id: event.appId,
    job_id: event.jobId,
    task_id: event.taskId,
    status: event.status,
  });
  if (markerError) {
    if ((markerError as { code?: string }).code === "23505") {
      return NextResponse.json({ ok: true, duplicate: true });
    }
    console.error("[dispatch-webhook] could not record event", {
      eventId: event.eventId,
      message: markerError.message,
    });
    return fail(500, "event store unavailable");
  }

  const { data: ride, error: rideError } = await client
    .from("rides")
    .select("id, user_id, reference, number, status")
    .eq("dispatch_job_id", event.jobId)
    .eq("dispatch_app_id", "flash")
    .maybeSingle();
  if (rideError) {
    console.error("[dispatch-webhook] ride lookup failed", {
      eventId: event.eventId,
      jobId: event.jobId,
      message: rideError.message,
    });
    await releaseMarker(client, event.eventId);
    return fail(500, "booking lookup failed");
  }

  let booking: Booking | null = null;
  if (ride) {
    const row = ride as RideMatch;
    booking = {
      kind: "ride",
      id: row.id,
      userId: row.user_id,
      reference: row.reference || row.number || row.id,
    };
  } else {
    const { data: parcel, error: parcelError } = await client
      .from("parcels")
      .select("id, user_id, tracking_number, status")
      .eq("dispatch_job_id", event.jobId)
      .eq("dispatch_app_id", "flash")
      .maybeSingle();
    if (parcelError) {
      console.error("[dispatch-webhook] parcel lookup failed", {
        eventId: event.eventId,
        jobId: event.jobId,
        message: parcelError.message,
      });
      await releaseMarker(client, event.eventId);
      return fail(500, "booking lookup failed");
    }
    if (parcel) {
      const row = parcel as ParcelMatch;
      booking = {
        kind: "parcel",
        id: row.id,
        userId: row.user_id,
        reference: row.tracking_number || row.id,
      };
    }
  }

  if (!booking) {
    await releaseMarker(client, event.eventId);
    return fail(409, "booking not linked yet", { retry: true });
  }

  const state = canonicalState(event.status);
  const patch: Record<string, unknown> = {
    status: flashStatusForEngine(event.status, booking.kind),
    dispatch_task_status: event.status,
    dispatch_status_synced_at: new Date().toISOString(),
  };
  if (event.taskId) patch.dispatch_task_id = event.taskId;

  const table = booking.kind === "ride" ? "rides" : "parcels";
  const { error: updateError } = await client.from(table).update(patch).eq("id", booking.id);
  if (updateError) {
    console.error("[dispatch-webhook] booking update failed", {
      eventId: event.eventId,
      jobId: event.jobId,
      bookingId: booking.id,
      message: updateError.message,
    });
    await releaseMarker(client, event.eventId);
    return fail(500, "booking update failed");
  }

  if (state === "delivered") {
    try {
      await releaseDriverPayoutForDispatch({ jobId: event.jobId });
    } catch (error) {
      console.error("[dispatch-webhook] driver payout release failed", {
        eventId: event.eventId,
        jobId: event.jobId,
        error,
      });
    }
    try {
      await notifyCompletion({
        userId: booking.userId,
        refType: booking.kind,
        refId: booking.id,
        reference: booking.reference,
      });
    } catch (error) {
      console.error("[dispatch-webhook] completion notification failed", {
        eventId: event.eventId,
        bookingId: booking.id,
        error,
      });
    }
  } else {
    try {
      await notifyBookingUpdate({
        userId: booking.userId,
        refType: booking.kind,
        refId: booking.id,
        reference: booking.reference,
        status: state,
      });
    } catch (error) {
      console.error("[dispatch-webhook] booking notification failed", {
        eventId: event.eventId,
        bookingId: booking.id,
        status: state,
        error,
      });
    }
  }

  return NextResponse.json({ ok: true });
}
