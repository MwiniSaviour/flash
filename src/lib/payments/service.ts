import "server-only";

import { currentUserId } from "@/lib/auth/server";
import { notifyCompletion, notifyPaymentReceived } from "@/lib/notifications/service";
import { createAdminClient } from "@/lib/supabase/admin";

import { computeCommission, platformSettings } from "./commission";
import {
  initPaystackTransaction,
  newReference,
  paystackConfigured,
  requestTransfer,
  verifyPaystackTransaction,
  type PaystackWebhookPayload,
} from "./paystack";

/**
 * Checkout and payouts.
 *
 * The platform collects the whole charge. Commission is computed here from the
 * stored settings, and seller/driver payouts are created pending — the driver
 * one is only released after the customer confirms delivery.
 */

export type CheckoutStart = {
  reference: string;
  checkoutUrl: string | null;
  accessCode: string | null;
  amountPesewas: number;
  email: string;
  demo: boolean;
};

export type TicketPaymentLine = {
  ticketId: string;
  eventId?: string | null;
  sellerUserId?: string | null;
  businessId?: string | null;
  quantity: number;
  unitPricePesewas: number;
  commissionPesewas: number;
  sellerNetPesewas: number;
};

function pesewas(cedis: number): number {
  return Math.max(0, Math.round(cedis * 100));
}

/** Creates the payment record and returns Paystack's hosted checkout URL. */
export async function startCheckout(input: {
  kind: "order" | "ticket" | "ride" | "parcel";
  userId: string;
  email: string;
  itemsCedis: number;
  deliveryFeeCedis: number;
  selfDelivery: boolean;
  orderId?: string;
  ticketId?: string;
  rideId?: string;
  parcelId?: string;
  businessId?: string | null;
  ticketLines?: TicketPaymentLine[];
}): Promise<CheckoutStart> {
  if (!paystackConfigured()) {
    return { reference: "", checkoutUrl: null, accessCode: null, amountPesewas: 0, email: "", demo: true };
  }

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const ticketLines = (input.ticketLines ?? []).filter((line) => line.quantity > 0);
  const commission =
    input.kind === "ticket" && ticketLines.length > 0
      ? commissionFromTicketLines(ticketLines)
      : computeCommission({
          itemsPesewas: pesewas(input.itemsCedis),
          deliveryFeePesewas: pesewas(input.deliveryFeeCedis),
          selfDelivery: input.selfDelivery,
          settings: await platformSettings(),
        });

  const reference = newReference();
  const firstTicketId = ticketLines[0]?.ticketId ?? input.ticketId ?? null;

  const { error } = await client.from("payments").insert({
    id: reference,
    user_id: input.userId,
    kind: input.kind,
    reference,
    provider: "paystack",
    status: "pending",
    amount_pesewas: commission.totalChargedPesewas,
    commission_pesewas: commission.totalPesewas,
    seller_net_pesewas: commission.sellerNetPesewas,
    driver_pesewas: commission.driverPesewas,
    order_id: input.orderId ?? null,
    ticket_id: firstTicketId,
    ride_id: input.rideId ?? null,
    parcel_id: input.parcelId ?? null,
    business_id: input.businessId ?? null,
  });

  if (error) throw error;

  if (input.kind === "ticket" && ticketLines.length > 0) {
    const { error: linesError } = await client.from("payment_ticket_lines").insert(
      ticketLines.map((line) => ({
        payment_id: reference,
        ticket_id: line.ticketId,
        event_id: line.eventId ?? null,
        business_id: line.businessId ?? null,
        seller_user_id: line.sellerUserId ?? null,
        quantity: line.quantity,
        unit_price_pesewas: line.unitPricePesewas,
        line_total_pesewas: line.unitPricePesewas * line.quantity,
        commission_pesewas: line.commissionPesewas,
        seller_net_pesewas: line.sellerNetPesewas,
      })),
    );

    if (linesError) {
      await client.from("payments").update({ status: "failed" }).eq("id", reference);
      throw linesError;
    }
  }

  const result = await initPaystackTransaction({
    amountPesewas: commission.totalChargedPesewas,
    email: input.email,
    reference,
    callbackUrl: `${process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}/payments/return`,
  });

  if (!result.ok || !result.checkoutUrl) {
    await client.from("payments").update({ status: "failed" }).eq("id", reference);
    throw new Error(result.message || "We could not start the payment.");
  }

  return {
    reference,
    checkoutUrl: result.checkoutUrl,
    accessCode: result.accessCode,
    amountPesewas: commission.totalChargedPesewas,
    email: input.email,
    // Both the Paystack transaction and the local ledger row exist.
    demo: false,
  };
}

function commissionFromTicketLines(lines: TicketPaymentLine[]) {
  const items = lines.reduce(
    (total, line) => total + Math.max(0, Math.round(line.unitPricePesewas)) * line.quantity,
    0,
  );
  const goodsPesewas = lines.reduce(
    (total, line) => total + Math.max(0, Math.round(line.commissionPesewas)),
    0,
  );
  const sellerNetPesewas = lines.reduce(
    (total, line) => total + Math.max(0, Math.round(line.sellerNetPesewas)),
    0,
  );

  return {
    goodsPesewas,
    deliveryPesewas: 0,
    totalPesewas: goodsPesewas,
    sellerNetPesewas,
    driverPesewas: 0,
    totalChargedPesewas: items,
  };
}

/**
 * Marks a verified charge as paid and creates the held payout rows.
 * Idempotent: a second webhook delivery does nothing.
 */
export async function fulfilPayment(payload: PaystackWebhookPayload): Promise<boolean> {
  const reference = payload.data?.reference;
  if (!reference || payload.event !== "charge.success" || payload.data?.status !== "success") {
    return false;
  }

  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data: payment, error } = await client
    .from("payments")
    .select("*")
    .eq("reference", reference)
    .maybeSingle();

  if (error) throw error;
  if (!payment) return false;

  if (payment.status === "success") {
    if (!payment.order_id) await releaseTicketSellerPayouts(client, payment.id);
    return false;
  }

  // Never trust the webhook alone: verify against Paystack and check the amount.
  const verified = await verifyPaystackTransaction(reference);
  if (
    verified.status !== "success" ||
    verified.amountPesewas === null ||
    verified.amountPesewas !== payment.amount_pesewas
  ) {
    return false;
  }

  const { data: fulfilment, error: fulfilError } = await client.rpc("fulfil_payment", {
    p_reference: reference,
  });
  if (fulfilError) throw fulfilError;

  const result = (fulfilment ?? {}) as {
    fulfilled?: boolean;
    reason?: string;
    payment_id?: string;
  };

  if (!result.fulfilled) {
    if (result.reason === "already_paid" && !payment.order_id) {
      await releaseTicketSellerPayouts(client, result.payment_id ?? payment.id);
    }
    return false;
  }

  const refType = payment.order_id
    ? "order"
    : payment.ticket_id
      ? "ticket"
      : payment.ride_id
        ? "ride"
        : "parcel";
  const refId =
    payment.order_id ?? payment.ticket_id ?? payment.ride_id ?? payment.parcel_id ?? payment.id;

  void notifyPaymentReceived({
    userId: payment.user_id,
    refType,
    refId,
    total: payment.amount_pesewas / 100,
    reference,
  });

  if (refType !== "order") {
    void notifyCompletion({ userId: payment.user_id, refType, refId, reference });
  }

  if (!payment.order_id) {
    await releaseTicketSellerPayouts(client, result.payment_id ?? payment.id);
  }

  return true;
}

async function releaseTicketSellerPayouts(
  client: AdminClient,
  paymentId: string,
): Promise<void> {
  const { data: payouts, error } = await client
    .from("payouts")
    .select("id, status")
    .eq("payment_id", paymentId)
    .eq("kind", "seller")
    .eq("status", "pending");

  if (error) throw error;

  for (const payout of payouts ?? []) {
    await releasePayout(payout.id, null);
  }
}

export function payoutTransferReference(payoutId: string): string {
  const safe = payoutId.replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 80);
  return `sld-payout-${safe}`;
}

/** Releases a single held payout through Paystack. */
async function releasePayout(payoutId: string, recipient: string | null): Promise<boolean> {
  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data: payout, error } = await client
    .from("payouts")
    .select("*")
    .eq("id", payoutId)
    .maybeSingle();

  if (error) throw error;
  if (!payout || payout.status !== "pending") return false;

  const code =
    recipient ??
    (payout.recipient_code ||
      (payout.kind === "seller"
        ? await sellerRecipient(client, payout.user_id, payout.business_id ?? null)
        : await driverRecipient(client, payout.payment_id)));

  if (!code) return false;

  const reference = payoutTransferReference(payoutId);
  const { data: claimed, error: claimError } = await client
    .from("payouts")
    .update({ status: "processing", recipient_code: code, transfer_reference: reference })
    .eq("id", payoutId)
    .eq("status", "pending")
    .select("id")
    .maybeSingle();

  if (claimError) throw claimError;
  if (!claimed) return false;

  let transfer: Awaited<ReturnType<typeof requestTransfer>>;
  try {
    transfer = await requestTransfer({
      recipient: code,
      amountPesewas: payout.amount_pesewas,
      reason: payout.reason || "ScalDive payout",
      reference,
    });
  } catch {
    // The provider may have accepted the transfer even though the request did
    // not return. Keep the claimed row for webhook reconciliation.
    console.error("[payments] transfer request failed");
    return false;
  }

  if (!transfer.ok) {
    await client
      .from("payouts")
      .update({ status: "failed" })
      .eq("id", payoutId)
      .eq("status", "processing");
    return false;
  }

  await client
    .from("payouts")
    .update({ transfer_code: transfer.transferCode ?? "" })
    .eq("id", payoutId)
    .eq("status", "processing");

  return true;
}

/**
 * Applies Paystack transfer webhooks to the payout ledger. A paid payout is
 * terminal: late failed/reversed events never downgrade it.
 */
export async function reconcilePayoutTransfer(input: {
  event: string;
  transferCode?: string;
  reference?: string;
}): Promise<boolean> {
  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const success = input.event === "transfer.success";
  const failed = input.event === "transfer.failed" || input.event === "transfer.reversed";
  if (!success && !failed) return false;

  const patch = success
    ? { status: "paid", paid_at: new Date().toISOString() }
    : { status: "failed", paid_at: null };

  const updateWhere = async (column: "transfer_code" | "transfer_reference", value: string) => {
    const { data, error } = await client
      .from("payouts")
      .update(patch)
      .eq(column, value)
      .in("status", ["pending", "processing"])
      .select("id");
    if (error) throw error;
    return Array.isArray(data) ? data.length > 0 : Boolean(data);
  };

  if (input.transferCode) {
    const updated = await updateWhere("transfer_code", input.transferCode);
    if (updated || !input.reference) return updated;
  }

  if (input.reference) {
    return updateWhere("transfer_reference", input.reference);
  }

  return false;
}

type AdminClient = NonNullable<ReturnType<typeof createAdminClient>>;

async function sellerRecipient(
  client: AdminClient,
  userId: string,
  businessId: string | null,
): Promise<string | null> {
  if (businessId) {
    const { data: business } = await client
      .from("businesses")
      .select("transfer_recipient_code")
      .eq("id", businessId)
      .eq("user_id", userId)
      .eq("settlement_verified", true)
      .maybeSingle();

    if (business?.transfer_recipient_code) return business.transfer_recipient_code;
  }

  const { data: profile } = await client
    .from("profiles")
    .select("transfer_recipient_code")
    .eq("id", userId)
    .maybeSingle();

  return profile?.transfer_recipient_code || null;
}

async function driverRecipient(client: AdminClient, paymentId: string): Promise<string | null> {
  const { data: payment } = await client
    .from("payments")
    .select("order_id, ride_id, parcel_id")
    .eq("id", paymentId)
    .maybeSingle();

  if (!payment) return null;

  // The order path is unchanged; rides and parcels carry the same driver id in
  // their own table, so the payout lookup has one shape for all three products.
  let driverId: string | null = null;

  if (payment.order_id) {
    const { data: order } = await client
      .from("orders")
      .select("rider_id")
      .eq("id", payment.order_id)
      .maybeSingle();
    driverId = order?.rider_id ?? null;
  } else if (payment.ride_id) {
    const { data: ride } = await client
      .from("rides")
      .select("rider_id")
      .eq("id", payment.ride_id)
      .maybeSingle();
    driverId = ride?.rider_id ?? null;
  } else if (payment.parcel_id) {
    const { data: parcel } = await client
      .from("parcels")
      .select("courier_id")
      .eq("id", payment.parcel_id)
      .maybeSingle();
    driverId = parcel?.courier_id ?? null;
  }

  if (!driverId) return null;

  const { data: driver } = await client
    .from("drivers")
    .select("payout_recipient_code")
    .eq("id", driverId)
    .maybeSingle();

  return driver?.payout_recipient_code || null;
}

/**
 * The engine's `delivered` event releases a ride or parcel's held driver payout.
 * Idempotent: a repeated poll or webhook finds no pending payout to release.
 */
export async function releaseDriverPayoutForDispatch(input: {
  jobId: string;
}): Promise<boolean> {
  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const [ride, parcel] = await Promise.all([
    client.from("rides").select("id").eq("dispatch_job_id", input.jobId).maybeSingle(),
    client.from("parcels").select("id").eq("dispatch_job_id", input.jobId).maybeSingle(),
  ]);

  const linked = [
    { column: "ride_id" as const, id: ride.data?.id ?? null },
    { column: "parcel_id" as const, id: parcel.data?.id ?? null },
  ].filter((entry): entry is { column: "ride_id" | "parcel_id"; id: string } => Boolean(entry.id));

  if (linked.length === 0) return false;

  let released = false;
  for (const entry of linked) {
    const { data: payments } = await client
      .from("payments")
      .select("id, status")
      .eq(entry.column, entry.id);

    for (const payment of payments ?? []) {
      if (payment.status !== "success") continue;

      const { data: payouts } = await client
        .from("payouts")
        .select("id")
        .eq("payment_id", payment.id)
        .eq("status", "pending");

      for (const payout of payouts ?? []) {
        if (await releasePayout(payout.id, null)) released = true;
      }
    }
  }

  return released;
}

/**
 * The customer confirms delivery. Only then does the driver get paid, and the
 * seller's held net is released too.
 */
export async function confirmDelivery(input: {
  orderId: string;
  userId: string;
}): Promise<{ ok: boolean; error?: string }> {
  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data, error } = await client.rpc("confirm_order_delivery", {
    p_order_id: input.orderId,
    p_user_id: input.userId,
  });
  if (error) throw error;

  const result = (data ?? {}) as { ok?: boolean; reason?: string };
  if (!result.ok) {
    if (result.reason === "not_delivered") {
      return { ok: false, error: "That order has not been delivered yet." };
    }
    return { ok: false, error: "That order is not yours." };
  }

  const { data: payment, error: paymentError } = await client
    .from("payments")
    .select("id, status")
    .eq("order_id", input.orderId)
    .maybeSingle();
  if (paymentError) throw paymentError;

  if (!payment || payment.status !== "success") return { ok: true };

  const { data: payouts, error: payoutsError } = await client
    .from("payouts")
    .select("id")
    .eq("payment_id", payment.id)
    .eq("status", "pending");
  if (payoutsError) throw payoutsError;

  for (const payout of payouts ?? []) {
    await releasePayout(payout.id, null);
  }

  return { ok: true };
}

/** Records a cash-on-delivery commission the seller still owes the platform. */
export async function recordCashCommission(input: {
  userId: string;
  itemsCedis: number;
  deliveryFeeCedis: number;
  selfDelivery: boolean;
  orderId?: string;
  ticketId?: string;
  rideId?: string;
  parcelId?: string;
  businessId?: string | null;
}): Promise<void> {
  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const commission = computeCommission({
    itemsPesewas: pesewas(input.itemsCedis),
    deliveryFeePesewas: pesewas(input.deliveryFeeCedis),
    selfDelivery: input.selfDelivery,
    settings: await platformSettings(),
  });

  const reference = newReference();
  const { error } = await client.from("payments").insert({
    id: reference,
    user_id: input.userId,
    kind: input.ticketId
      ? "ticket"
      : input.rideId
        ? "ride"
        : input.parcelId
          ? "parcel"
          : "order",
    reference,
    provider: "cash",
    status: "cash",
    amount_pesewas: commission.totalChargedPesewas,
    commission_pesewas: commission.totalPesewas,
    seller_net_pesewas: commission.sellerNetPesewas,
    driver_pesewas: commission.driverPesewas,
    order_id: input.orderId ?? null,
    ticket_id: input.ticketId ?? null,
    ride_id: input.rideId ?? null,
    parcel_id: input.parcelId ?? null,
    business_id: input.businessId ?? null,
    paid_at: new Date().toISOString(),
  });

  if (error) throw error;
}

/** A signed-out caller never reaches the payout actions. */
export async function payoutCaller(): Promise<string | null> {
  return currentUserId();
}

/**
 * Starts a Paystack charge for a commission the planner owes (typically a free
 * event). The payment row already carries the amount, reference and payer; the
 * same pending reference is reused so an old checkout URL cannot be stranded.
 */
export async function startCommissionCheckout(input: {
  paymentId: string;
  email: string;
}): Promise<{ ok: boolean; checkoutUrl: string | null; error?: string }> {
  const client = createAdminClient();
  if (!client) throw new Error("Database is not configured");

  const { data: payment, error } = await client
    .from("payments")
    .select("*")
    .eq("id", input.paymentId)
    .maybeSingle();

  if (error) throw error;
  if (!payment) return { ok: false, checkoutUrl: null, error: "That charge is no longer here." };
  if (payment.status === "success") {
    return { ok: false, checkoutUrl: null, error: "That commission is already settled." };
  }
  if (payment.status !== "pending") {
    return { ok: false, checkoutUrl: null, error: "That charge can no longer be paid." };
  }

  const amount = Number(payment.amount_pesewas);
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, checkoutUrl: null, error: "There is no commission to pay." };
  }

  const reference = String(payment.reference ?? "").trim();
  if (!reference) {
    return { ok: false, checkoutUrl: null, error: "That charge is missing its reference." };
  }

  const result = await initPaystackTransaction({
    amountPesewas: amount,
    email: input.email,
    reference,
  });

  if (!result.ok || !result.checkoutUrl) {
    return { ok: false, checkoutUrl: null, error: result.message || "Payment could not start." };
  }

  return { ok: true, checkoutUrl: result.checkoutUrl };
}
