# Production smoke - Flash

Run these after any deploy. Secrets are set on the Vercel project only; never
paste values into a file, chat or commit.

## Automated

```bash
npm run check
npm run build
npm run db:check
npm run media:check
npx vitest run
```

Expected: all pass; no `demo: true` path in a successful write.

## Database API

Flash does not use a Supabase cloud project. The server talks to the VPS
PostgREST API through `DATABASE_API_URL`, set to
`https://db-api.flash.scalmint.com` in Vercel Production and
`https://db-api.flash.scalmint.com/staging` in Preview/Development. The old
`db-api.scaldive.scalmint.com` hostname is not configured. The server-only
`DATABASE_SERVICE_ROLE_KEY` is an HS256 JWT signed with the VPS
`PGRST_JWT_SECRET`. There is no browser database credential. `assertProductionEnv()`
fails the production path with `Flash is not configured: <missing keys>` when the
database, Clerk session or Cloudinary credentials are absent; no fixture is
presented as real data. It does not enforce Clerk webhook, Paystack, dispatch or
notification credentials, so a green build does not prove those providers work.
Smoke them below.

## Clerk identity sync

1. Confirm `CLERK_WEBHOOK_SECRET` is set in Vercel Production (and in any
   environment where Clerk sync should run).
2. Confirm the Clerk dashboard endpoint points at
   `https://scaldive.scalmint.com/api/webhooks/clerk` and subscribes to
   `user.created`, `user.updated` and `user.deleted`.
3. Sign in as a new test customer: `profiles` contains a row created by
   `user.created` and the Clerk public metadata carries `role: "customer"`.
4. Update the test user's name/email/avatar in Clerk and confirm the profile row
   updates on the next read; delete the test user and confirm the row is removed.
5. A request with a missing or invalid webhook signature is rejected (`401`);
   an unset `CLERK_WEBHOOK_SECRET` returns `503`.

## Admin access

- `/admin` redirects to `/admin/approvals`, the Flash business-approvals queue;
  `/admin/banners` is the local banner editor.
- Every other `/admin/*` route redirects to the shared ScalMart console
  (`https://admin.ecommerce.scalmint.com/admin?project=flash`).
- `ADMIN_HOST`, if set, is only a legacy alias host: its root and `/admin*`
  redirect to the unified console and all paths except `/sign-in*`,
  `/api/webhooks*` and `/admin/banners` return `404`.
- `requireAdmin()` grants admin actions only with Clerk
  `publicMetadata.role === "admin"` or a mirrored `profiles.role = 'admin'`.
- A pending application is visible at `/admin/approvals` to a Flash admin, and
  approving it sets `businesses.status = 'approved'`.

## Location-sensitive catalogue

1. Sign in as a customer.
2. With a Wa position, open `/events` and `/food`: only Wa rows appear.
3. With an Accra position, only Accra rows appear.
4. Deny permission with no cached city: every available area appears.
5. `/search?q=<term>` finds rows from any city.

## Business onboarding

1. Sign in as a customer and submit `/business/apply` for a kitchen or an events
   company.
2. Confirm the application row has `status = pending`, the seller row exists,
   Clerk public metadata carries `role: "business_owner"` and the profile has
   `role = "business"`.
3. Open `/dashboard`, `/dashboard/products` and the matching console
   (`/dashboard/restaurant/<businessId>` or `/dashboard/events/<businessId>`):
   all open instead of returning `404`; an events console must not `404` on any
   of its sections (Overview, Tickets, Events, Ticket types, Attendees, Requests,
   Payments). The dashboard and profile say the application is under review.
4. As a Flash admin, open `/admin/approvals`: the application appears at the top
   with Approve and Decline actions.
5. Approve the application; confirm `businesses.status = 'approved'` and the
   applicant can publish from the console.
6. Confirm a customer with no business still gets `404` at `/dashboard`.

## Seller CRUD

1. Sign in with one of the five seller accounts (`business_owner` role, or the
   legacy `seller` alias).
2. Open `/dashboard/products`: only that seller's rows appear.
3. Create an event and a kitchen; verify both appear on the storefront in their city.
4. Edit both; verify the changed title/description appears.
5. Attempt an edit on another seller's id by URL or API: expect `Not your product`.
6. Unlist an event; verify it no longer appears as trending.

## Media

- New uploads go through `uploadImageAction`; confirm the Cloudinary asset is
  webp, at most 2400px and stored under `CLOUDINARY_FOLDER`.
- No product row points at `/assets/images/`.

## Payments and commissions

- Paystack posts to the shared Scalmint hub at
  `https://affiliate.scalmint.com/api/paystack-webhook`, not directly to Flash.
  Production uses the hub's pair mode on the VPS:
  `HUB_SUBSCRIBER_NAMES=operasch,flash`, `HUB_SUBSCRIBER_FLASH_URL=https://scaldive.scalmint.com/api/webhooks/paystack`,
  `HUB_SUBSCRIBER_FLASH_PREFIXES=FLP-,FLC-` and
  `HUB_SUBSCRIBER_FLASH_SECRET` equal to Flash's `PAYSTACK_WEBHOOK_SECRET`.
  With the JSON `HUB_SUBSCRIBERS` form, Flash is an entry in the array; any
  non-empty value, including `[]`, overrides pair mode, so use one format only.
- A hub delivery carries `x-hub-signature: t=<ms>,v1=<hex>`, where `v1` is
  HMAC-SHA256 over `<timestamp>.<raw body>` with a 5-minute window; a direct
  Paystack delivery carries `x-paystack-signature`. Both are accepted, but a bad
  or stale signature is `401` before any database write. A harmless signed
  `hub.probe` event with no `data` id returns `200 {"status":"ignored"}` when
  the shared secret matches.
- A paid ticket/order/ride/parcel appears in Bookings and Track after
  verification, exactly once, with one `paystack_events` ledger row.
- Commission is computed from database prices on the server: ticket sales,
  food orders and ride/parcel jobs each produce a payment row with the expected
  commission pesewas. The browser never supplies the commission.
- Progress and ETA appear only once a rider is assigned and the state is on the
  way, arriving or delivered.

## Smart dispatch assignment

1. Confirm `DISPATCH_APP_KEYS=flash:<key>` is set on `scalmart-api` (the legacy
   `JOBFINDER_API_KEY` alone rejects Flash with 401). Redeploy that project after
   changing the variable.
2. Confirm a fresh approved, online Flash driver membership exists; a stale
   `last_location_at` makes assignment report `no-drivers`.
3. `POST /v1/jobs` with `x-jobfinder-key` and `x-app-id`, then `GET /v1/jobs/:id`.
   The expected first state is `unassigned`; after
   `POST /v1/admin/assignment-sweep` it becomes `offered` with
   `assignmentStatus = "offered"`.
4. Flash's adapter maps `offered` to "Rider offered" and `accepted` to "Rider
   assigned" without exposing distance or ETA before a rider is assigned.
5. `POST /v1/jobs/:id/cancel` cancels the engine job and clears the offer; a
   second call is a safe no-op. The customer's Cancel control on the ride or
   parcel detail page calls it before Flash marks the local row cancelled.

## Live tracking

- `GET /api/live` returns 401 without a session and `text/event-stream` with
  `cache-control: no-store` for a signed-in user.
- A dispatch status change refreshes Track/Bookings without a manual reload.
- The stream emits only `event: refresh` with `data: {}` — never rows, emails,
  tokens or user ids.

## Security

- No secret appears in `NEXT_PUBLIC_*`, source, logs or `git diff`.
- Payment writes with no database throw `Database is not configured`; they never
  return `ok: true`.
- The service-role key is imported only through `src/lib/supabase/admin.ts`,
  guarded by `server-only`.

## Rollback

- Re-deploy the previous Vercel deployment from the deployment list.
- Database changes are additive; revert the latest migration before
  re-deploying code that depends on it.

## Remaining blockers

- `CLERK_WEBHOOK_SECRET` is configured in Vercel Production for
  `https://scaldive.scalmint.com/api/webhooks/clerk`; Preview and Development
  lack it, so Clerk identity sync can only be smoked in Production until a
  staging Clerk webhook is configured.
- Preview and Development use the separate `flash_staging` database and token
  (`https://db-api.flash.scalmint.com/staging`). Staging contains the generated
  fixture seed and is safe for test writes, but lacks full provider credentials
  (`CLERK_WEBHOOK_SECRET`, Paystack, Cloudinary, dispatch, notifications).
  Production Paystack keys were removed from Preview/Development; never copy
  production tokens or provider secrets there.
- Cloudinary backfill of catalogue images and deletion of local files.
- Clerk seller provisioning (five accounts and their `seller_user_id` rows).
