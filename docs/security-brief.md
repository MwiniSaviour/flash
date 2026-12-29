# ScalDive Security Brief

**Date:** 2026-12-29
**Scope:** ScalDive (`feat/ghana-ride-classes`, `d4748c7`): payment, orders, bookings, and access paths. Static review only; no live production requests were sent.

## Confirmed code-level findings

### 1. High — `reserve_ticket` / `release_ticket` are callable by PUBLIC

- **Location:** `supabase/migrations/20261119130000_free_events_tickets.sql:57-146`, `supabase/migrations/20261226170000_event_end_date_and_unlimited_tickets.sql:37-120`; PostgREST anon exposure in `ops/flash/docker-compose.yml:45-48` and `ops/flash/nginx-db-api.conf:15-16`.
- **Issue:** Both functions are `SECURITY DEFINER`. The migration grants `EXECUTE` to `service_role` but never revokes the PostgreSQL default `EXECUTE` grant to `PUBLIC`. With PostgREST's `anon` role and public `/rest/v1/rpc/*`, both functions are callable without service-role authentication.
- **Impact:** An authenticated user with their own profile id can call `reserve_ticket` with attacker-controlled `p_ticket_id`, `p_user_id`, `p_quantity`, `p_unit_price_pesewas`, `p_commission_pesewas`, and `p_status = 'confirmed'`, minting confirmed tickets without payment and mutating event inventory/counters. Anonymous callers can pass any existing profile id. `release_ticket` can delete pending tickets by id.
- **Fix:** Add explicit `REVOKE EXECUTE ... FROM PUBLIC, anon, authenticated` for both signatures and keep only `service_role`. Add server-side function checks for positive quantity and valid status/pricing.

### 2. High — Anonymous read of `ticket_requests` PII

- **Location:** `supabase/migrations/20261119130000_free_events_tickets.sql:28-54`, `:142`; same PostgREST exposure.
- **Issue:** `public.ticket_requests` is created without `ENABLE ROW LEVEL SECURITY`, then `SELECT` is granted to `anon, authenticated`. No later migration enables RLS for this table, and there are no policies anywhere in the migrations.
- **Impact:** `GET /rest/v1/ticket_requests?select=*` exposes requester names, phone numbers, emails, notes, and user ids to anonymous callers.
- **Fix:** Enable RLS, revoke anonymous `SELECT`, and add only the necessary owner/planner policies. Keep server-side admin access via the service role.

### 3. High — Batch ticket checkout confirms only the first ticket

- **Location:** `src/lib/flash/actions.ts:1334-1352`, `:1398-1407`; `src/lib/payments/service.ts:158-167`.
- **Issue:** `bookTicketBatch` reserves every ticket, totals the whole basket, then creates one payment with `ticketId: made[0]`. `fulfilPayment` updates only `payment.ticket_id`; the remaining tickets keep `status = 'pending'` and have no payment reference.
- **Impact:** A customer can pay for multiple tiers but only the first ticket becomes confirmed. Seller payout ownership is resolved from the first ticket's event only, so a cross-event basket credits the first event owner for the whole basket.
- **Fix:** Persist all ticket ids on the payment/basket (or create one payment per ticket) and confirm all matching tickets atomically on fulfilment. Attribute commission/payees from the stored lines, not from one ticket id.

### 4. High — Failed dispatch still starts checkout for a cancelled booking

- **Location:** `src/lib/flash/actions.ts:899-937`, `:1117-1160`; failure path in `src/lib/flash/actions.ts:271-281`.
- **Issue:** When `handoffToDispatch` fails it marks the ride/parcel row `cancelled`, but `requestRide` and `sendParcel` only log the error and still call `checkoutForDispatch`. They also return `ok: true`. An online payment intent is therefore created for a cancelled booking.
- **Impact:** A customer can be charged for a ride or parcel that was already cancelled and never dispatched.
- **Fix:** Return an error immediately when the handoff fails or the booking is cancelled; only create checkout after a successful, non-cancelled dispatch state. Void any already-created payment on subsequent cancellation.

### 5. High — Payment fulfilment and payout release are not atomic and lack transfer idempotency

- **Location:** `src/lib/payments/service.ts:122-145`, `:226-252`, `:258-300`; `src/lib/payments/paystack.ts:165-178`.
- **Issue:** `fulfilPayment` reads payment status, verifies, then updates without an atomic status claim. `releasePayout` similarly reads `pending`, updates to `processing`, then calls `requestTransfer`. Paystack transfers have no reference/idempotency key. Concurrent verify/webhook calls, duplicate dispatch events, or repeated confirmation calls can both pass the checks.
- **Impact:** Duplicate Paystack transfers, duplicate payout side effects, and inconsistent payment state. The fixed payout ids prevent duplicate ledger rows but do not prevent two transfer requests for the same payout.
- **Fix:** Claim states atomically (`UPDATE ... WHERE status = 'pending' RETURNING ...`), use a unique transfer reference/idempotency key, and reconcile Paystack webhook/transfer status rather than marking `paid` immediately.

### 6. High — Ticket seller payouts are inserted as `processing` and never released

- **Location:** `src/lib/payments/service.ts:226-252`, `:258-269`.
- **Issue:** For a ticket payment (`payment.order_id` is null), the seller payout is inserted with `status = 'processing'` (`:233`). The same function then calls `releasePayout` (`:250-252`), but `releasePayout` returns `false` when status is already `processing` (`:269`). The only other release paths filter for `pending` payouts.
- **Impact:** Ticket seller revenue stays in `processing` indefinitely and is never transferred, despite the comment that ticket seller payouts can be released immediately.
- **Fix:** Create ticket seller payouts as `pending` before releasing, or make the release state machine support a legitimate claimed `processing` transfer with idempotent retry.

### 7. High — Client-controlled coordinates/distance determine ride and parcel fares

- **Location:** `src/lib/flash/actions.ts:865-873` (rides), `:1068-1074` (parcels).
- **Issue:** Ride distance is computed from client-supplied pickup/dropoff points with a 3.8 km fallback. Parcel distance is taken directly from `input.distanceKm` when points are omitted. The server does not geocode/validate the addresses against the supplied coordinates or reject client-supplied distance.
- **Impact:** A client can submit matching/nearby points or a low `distanceKm` to underpay the fare and manipulate the driver payout/dispatch location while the textual addresses say otherwise.
- **Fix:** Derive distance server-side from validated addresses or a trusted routing source; never accept client `distanceKm`; validate coordinates and enforce route/minimum bounds.

### 8. Medium — Orders accept menu items from another restaurant

- **Location:** `src/lib/flash/actions.ts:581-599`, `:603-661`, `:668-691`; seller resolution at `src/lib/payments/service.ts:194-235`.
- **Issue:** Menu items are fetched only by `.in("id", ids)` and never filtered by `restaurant_id = input.restaurantId`. The order is stored against the selected restaurant, and fulfilment resolves the seller payout from that restaurant's owner.
- **Impact:** A caller can mix items from other kitchens into an order, underpay delivery based on the selected kitchen, and route payment/payout away from the actual item seller.
- **Fix:** Constrain the menu-item query by `restaurant_id` and reject any line that does not belong to the selected kitchen. Snapshot the selling business/owner on each order line for settlement.

### 9. Medium — Delivery confirmation releases payouts without a delivered state

- **Location:** `src/lib/payments/service.ts:422-465`; `src/lib/flash/actions.ts:1181-1200`.
- **Issue:** `confirmDelivery` checks order ownership but not order status or dispatch completion. Any successful-payment order owned by the caller can be marked `delivered` and have pending payouts released immediately.
- **Impact:** A buyer (or colluding buyer/seller) can bypass the delivery hold and release seller/driver funds before fulfilment.
- **Fix:** Require a server-verified delivered state/fulfilment event before release, and make the confirmation transition itself atomic and idempotent.

### 10. Medium — Commission checkout overwrites the payment reference

- **Location:** `src/lib/payments/service.ts:527-567`; caller `src/lib/flash/business-actions.ts:1651-1683`.
- **Issue:** Each call creates a new Paystack transaction and then overwrites `payments.reference` on the existing row. The old checkout URL remains payable, while `fulfilPayment` looks up the payment by the new reference only.
- **Impact:** A planner can pay the old checkout and receive no credited settlement; repeated calls create orphan Paystack transactions and payment state drift.
- **Fix:** Do not mutate the reference of an existing payment. Use an idempotent payment intent (reuse the same reference while pending, or create a new payment row per attempt), and cancel/expire stale checkouts.

### 11. Medium — Checkout exceptions leave ticket reservations held

- **Location:** `src/lib/flash/actions.ts:344-353`, `:419-432`; batch path `:1334-1343`, `:1398-1420`.
- **Issue:** `startCheckout` can throw on database insert or network failure. Both single and batch ticket flows release reservations only when `checkoutUrl` is falsy; an exception skips `release_ticket` entirely.
- **Impact:** A payment-provider/network error leaves pending tickets holding inventory, with no visible reservation-expiry job to reclaim them.
- **Fix:** Wrap reservation plus checkout in `try/catch/finally` and release all held tickets on any failure; add an expiry sweeper for abandoned pending tickets.

### 12. Medium — Cash batch path creates pending tickets with no payment or commission record

- **Location:** `src/lib/flash/actions.ts:1295-1393`, `:1398-1427`; UI currently passes `allowCash={false}` in `src/components/events/EventsCheckout.tsx:147`.
- **Issue:** `bookTicketBatch` accepts `paymentMethod: "cash"`, reserves paid tickets as `pending`, then skips both checkout and `recordCashCommission`. It returns success. The free-line path also creates pending commission rows without `ticket_id`.
- **Impact:** If the server action is called directly with `cash`, tickets remain pending and no cash payment/commission ledger exists; the UI and action contract disagree.
- **Fix:** Reject `cash` for batch checkout or implement the same confirmation/commission recording as the single-ticket flow, and link due payments to their ticket ids.

### 13. Low/Medium — Seller image uploads require only any signed-in session

- **Location:** `src/lib/media/actions.ts:40-48`, `:65-66`; `src/lib/media/cloudinary.ts:58-108`.
- **Issue:** Non-promo uploads (`cover`, `dish`, `poster`) only check `currentUserId()`, not seller/business ownership or role. Any signed-in user can repeatedly upload up to 8 MB images into their own Cloudinary folder.
- **Impact:** Authenticated storage/cost abuse; attachment to a business still requires ownership checks, so direct data modification was not confirmed.
- **Fix:** Gate seller image kinds behind seller/business authorization or a separate upload endpoint, and add per-account rate/size quotas.

## Suggested fix order

1. Lock down `reserve_ticket` / `release_ticket` and `ticket_requests` RLS first.
2. Fix batch ticket fulfilment, dispatch-failure checkout, and reservation cleanup.
3. Make payment/payout transitions atomic and idempotent.
4. Enforce server-side fare/order validation and commission payment references.

No separate shared-service defect was confirmed in this pass; the dispatch-related issue is in ScalDive's handling of the shared dispatch result.
