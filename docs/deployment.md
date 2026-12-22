# Deploying ScalDive to Vercel

ScalDive is a Next.js 16 App Router app. Every service screen reads through
`src/lib/flash/repository.ts`: with no database credentials the app serves seeded
demo data; with them it reads the VPS Postgres/PostgREST stack in `ops/flash/`.
Clerk and Cloudinary mount the same way, so a deployment with no service keys is
a fully working demo.

## What is in the repo

| File | Purpose |
|---|---|
| `vercel.json` | framework detection, `npm ci` + `npm run build`, quiet GitHub checks |
| `next.config.mjs` | headers, image optimisation, Vercel-aware settings |
| `.vercelignore` | keeps the separate Capacitor app and local artefacts out of the build |
| `.env.example` | every variable, documented |
| `supabase/migrations/` | the schema, mirrored into `src/lib/supabase/schema.sql` |

## First deployment

1. Vercel → **Add New → Project → Import Git Repository** → `MwiniSaviour/flash`.
   Framework detection must pick **Next.js**; `vercel.json` pins install and build
   commands. The build uses `--webpack` deliberately (Turbopack is unavailable on
   the Termux dev host), and it works unchanged on Vercel.
2. No environment variables are required for a demo deployment. Build and open
   the deployment: Home, Events, Ride, Food, Track and Parcel all work on the
   fixtures, with the demo customer in the header.
3. To go live, set the variables below under **Settings → Environment Variables**
   and redeploy.

## Environment variables

| Variable | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | Production | Final origin, currently `https://scaldive.scalmint.com`, no trailing slash. Leave unset on Preview so each deployment uses its own host. |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | All | Support address shown in Help & Support. |
| `NEXT_PUBLIC_SCALMART_ADMIN_URL` | Production | Shared ops console base, `https://admin.ecommerce.scalmint.com/admin`. Flash's non-local `/admin/*` routes and a set `ADMIN_HOST` redirect here with `?project=flash`; `/admin`, `/admin/approvals` and `/admin/banners` render locally. |
| `ADMIN_HOST` | Optional legacy | Optional legacy alias for an old Flash-only host. Leave unset; do not use `admin.scaldive.scalmint.com` or `admin.scalmint.com` (the separate ScalMint Ops project). When set, that host's `/` and `/admin*` redirect to the shared console and the rest 404s except `/sign-in*`, `/api/webhooks*` and `/admin/banners`. |
| `DATABASE_API_URL` | Server only | VPS PostgREST HTTPS origin: `https://db-api.flash.scalmint.com` in Production, `https://db-api.flash.scalmint.com/staging` in Preview/Development. No Supabase cloud project. |
| `DATABASE_SERVICE_ROLE_KEY` | Server only | Signed HS256 `service_role` JWT for PostgREST; bypasses RLS. Preview/Development use a staging-only token. |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | All | Clerk session provider. |
| `CLERK_SECRET_KEY` | Server only | Clerk server session. |
| `CLERK_WEBHOOK_SECRET` | Server only | Required for verified Clerk → profile sync (`user.created`, `user.updated`, `user.deleted`). Without it `/api/webhooks/clerk` returns 503 and profiles are only created lazily on the first write. |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | All | Public cloud name for uploads. |
| `CLOUDINARY_API_KEY` | Server only | Upload credential. |
| `CLOUDINARY_API_SECRET` | Server only | Upload credential. |
| `CLOUDINARY_FOLDER` | All | Defaults to `flash`. |
| `PAYSTACK_PUBLIC_KEY` | All | Public key served to the browser for inline checkout. Use `pk_test_` outside Production. |
| `PAYSTACK_SECRET_KEY` | Server only | Paystack API key. Use `sk_test_` outside Production. |
| `PAYSTACK_WEBHOOK_SECRET` | Server only | Shared Scalmint hub subscriber secret; must match Flash's subscriber secret on the hub (`HUB_SUBSCRIBER_FLASH_SECRET` in pair mode, or the Flash entry's `secret` in `HUB_SUBSCRIBERS`). |

Local `.env.local` files are for demo-mode UI work; a local file can hold stale
or non-production values. In production `assertProductionEnv()` fails loudly with
the missing key names when the database, Clerk session or Cloudinary credentials
are absent; no fixture is presented as real data. It does not enforce Paystack,
Clerk webhooks, dispatch, notifications or other optional providers, so a green
build does not prove those are configured. Smoke them separately using
`docs/production-smoke.md`.

## Shared Paystack webhook hub

The shared Scalmint hub runs on the VPS and is reached at
`https://affiliate.scalmint.com/api/paystack-webhook`. Flash is a subscriber, not
a second Paystack webhook target. The hub verifies Paystack's signature, dedupes
on `hub:<reference>`, and POSTs the raw payload to Flash at
`https://scaldive.scalmint.com/api/webhooks/paystack` with `x-hub-signature`.

- Flash's `PAYSTACK_WEBHOOK_SECRET` must equal its subscriber secret on the hub.
  Production currently uses pair mode on the VPS:
  `HUB_SUBSCRIBER_NAMES=operasch,flash`, `HUB_SUBSCRIBER_FLASH_URL`,
  `HUB_SUBSCRIBER_FLASH_SECRET` and `HUB_SUBSCRIBER_FLASH_PREFIXES=FLP-,FLC-`.
  With the JSON form, Flash is an entry in `HUB_SUBSCRIBERS`. Any non-empty
  `HUB_SUBSCRIBERS` value, including `[]`, takes precedence over pair mode and
  disables it, so configure one form or the other, not both.
- Set Flash's prefixes to `FLP-` and `FLC-` so Flash checkout and commission
  charges are delivered.
- Flash verifies `x-hub-signature` as `t=<ms>,v1=<hex>` where `v1` is
  HMAC-SHA256 over `<timestamp>.<raw body>`, with a 5-minute timestamp window.
  It then keeps its `paystack_events` idempotency ledger and server-side Paystack
  verification before fulfilment.
- Direct Paystack callbacks signed with `x-paystack-signature` remain accepted
  as a fallback while the hub cutover is completed.
- A harmless signed `hub.probe` event with no `data` id returns
  `200 {"status":"ignored"}` when the secret matches, and `401` when it does not.

## Admin access

Flash hosts the admin views that need its own database, and keeps the shared ops
console for everything else.

- `/admin` redirects to `/admin/approvals`, the business-approvals queue. It
  lists pending kitchen and events applications first and lets an admin approve
  or decline them. `/admin/banners` is the sidebar-banner editor.
- Every other `/admin/*` route redirects to the shared ops console at
  `https://admin.ecommerce.scalmint.com/admin` with `?project=flash`
  (`src/proxy.ts`). The approvals header also links there.
- Business approvals render in Flash because the `businesses` table lives in
  Flash's Postgres database; the shared ScalMart console has no Flash DB
  connection.
- Set `NEXT_PUBLIC_SCALMART_ADMIN_URL=https://admin.ecommerce.scalmint.com/admin`
  in production and leave `ADMIN_HOST` unset.
- Do not point any admin link at `admin.scalmint.com`; that host belongs to the
  separate ScalMint Ops project.
- Do not create a separate `admin.scaldive.scalmint.com` console or CNAME.

`ADMIN_HOST` is an optional legacy alias. When set to a hostname pointed at this
project, the proxy redirects that host's `/` and `/admin*` to the shared console
and returns 404 for anything except `/sign-in*`, `/api/webhooks*` and
`/admin/banners`. It does not change where the approvals queue is rendered.
Leave it unset unless such a DNS alias exists; do not add a new admin domain for
Flash just to reach the console.

`requireAdmin()` protects the local admin pages and every admin server action
(`src/lib/admin/actions.ts`). It accepts Clerk
`publicMetadata.role === "admin"` or a mirrored `profiles.role = 'admin'`, so a
hostname alone never grants access. The shared ops console uses a separate Clerk
application: signing in there does not grant Flash admin rights. Sign in to
Flash with an account that has the admin role and open
`https://scaldive.scalmint.com/admin`.

If Flash or the shared console denies access after signing in, the account has
no admin role. Roles live in Clerk's **public metadata** so they are visible in
the Clerk Dashboard:

1. Open **Users → [the account] → Metadata → Public → Edit**.
2. Set `{ "role": "admin" }` for staff who need Flash admin actions.
3. Set `{ "role": "business_owner" }` for kitchen and event owners who manage
   the business console at `/dashboard`. This role, the legacy
   `{ "role": "seller" }` alias, or an administrator can open it; an account
   that already owns a business in the database can also open it while a newly
   granted role is still refreshing. Applying for a business grants
   `business_owner` from the app and mirrors `profiles.role = "business"`.
4. Set `{ "role": "customer" }` for everyone else. The Clerk `user.created`
   webhook assigns this default once `CLERK_WEBHOOK_SECRET` is configured;
   `roleOf()` also defaults missing or unknown roles to `customer`.

The four role labels are `Administrator` (`admin`), `Business owner`
(`business_owner`), `Seller` (`seller`, the legacy alias for
`business_owner`) and `Customer` (`customer`) (`src/lib/flash/roles.ts`). Each
appears as the `role` value on the user's Clerk Dashboard profile. Changing a
role applies to the next session token; sign out and back in if access does not
update immediately.

If the unified console rejects your account, check that the same Clerk user has
the right role there; if a Flash admin action returns "You do not have access to
this action", check `publicMetadata.role` above.

## Database

Flash uses the VPS Postgres/PostgREST stack in `ops/flash/`, not a Supabase cloud
project. Apply `supabase/migrations/*.sql` in filename order, then load
`supabase/seed.sql` for the demo content (see `ops/flash/deploy.sh`). The schema
mirror and seed are generated — after changing a migration or fixture run:

```bash
npm run db:schema
npm run db:seed
npm run db:check
```

`npm run db:check` proves the seed matches the migrations; it should stay green
in CI. Schema changes are additive: add a new migration instead of editing one
that a database has already run.

### Database API hostname

PostgREST binds to `127.0.0.1:3001` on the VPS. `ops/flash/nginx-db-api.conf`
exposes it at `https://db-api.flash.scalmint.com/rest/v1/` over HTTPS. Its DNS A
record points at the VPS; TLS is a Let's Encrypt certificate managed by certbot.
Set `DATABASE_API_URL` to `https://db-api.flash.scalmint.com` in production. The
old `db-api.scaldive.scalmint.com` hostname is not configured and must not be used.

The checked-in nginx file only takes effect on the VPS after it is copied into
the nginx configuration and reloaded; changing this repository does not update
nginx by itself.

### Staging database

Preview and Development use the staging stack on the same VPS: the
`flash_staging` database in the `flash-db` cluster, served by the
`rest-staging` PostgREST container on `127.0.0.1:3005` with its own
`PGRST_STAGING_JWT_SECRET` and `service_role` token, and exposed at
`https://db-api.flash.scalmint.com/staging`. It is seeded from the generated
`supabase/seed.sql` and is safe for test writes; it is not a copy of production.
Keep staging and production tokens separate: never point Preview/Development or
a local tunnel at the production `/rest/v1/` path or token. The staging token
lives in `/opt/flash/.env.staging-token` on the VPS, not in git.

## Shared dispatch provisioning

The engine lives in the ecommerce repo's `scalmart-api` Vercel project. Flash's
`DISPATCH_API_KEY` must be registered there as
`DISPATCH_APP_KEYS=flash:<key>`; the legacy `JOBFINDER_API_KEY` alone will reject
Flash with 401. After changing that variable, redeploy `scalmart-api`.

Assignment needs at least one driver with a membership in `scalmart.driver_app_memberships`
where `app_id = 'flash'`, `status = 'approved'`, `availability = 'online'` and
`last_location_at` is recent. A stale location makes the engine report
`assignmentStatus = "no-drivers"` even though a membership exists. Driver
location is written by the driver app's location endpoint, not by the customer
app.

## Rendering and previews

- Service screens are dynamic (`force-dynamic`) so a booking made now appears on
  Bookings and Track immediately.
- The sitemap is ISR (1h). If the database is unreachable at build time it falls
  back to the static routes instead of failing the deployment.
- Preview deployments carry `X-Robots-Tag: noindex` and use their own host for
  canonical URLs when `NEXT_PUBLIC_SITE_URL` is production-only.
- `next.config.mjs` sets `X-Content-Type-Options`, `Referrer-Policy`,
  `Permissions-Policy` and HSTS on every route. The image optimizer is on on
  Vercel (native `sharp`) and off on Termux (WASM-only build).

### Testing on Preview and Development

Production variables belong in Vercel Production. For visual and integration
checks, push a branch and use the resulting Vercel Preview deployment
(`npx vercel ls` lists deployments; `npx vercel env ls` lists variables;
`npx vercel project ls` crashes with a Node out-of-memory error, so do not use it).

Current limits, as audited in December 2026:

- Preview and Development use the staging `DATABASE_API_URL`
  (`https://db-api.flash.scalmint.com/staging`) and a staging-only
  `DATABASE_SERVICE_ROLE_KEY` backed by `flash_staging`. Staging contains the
  generated fixture seed and is safe for test writes; it is not a copy of
  production. Never reuse the production URL or token on Preview.
- Preview/Development lack the full production provider set, including
  `CLERK_WEBHOOK_SECRET`, `PAYSTACK_WEBHOOK_SECRET`, Cloudinary, dispatch and
  notification credentials. The live Paystack keys are absent from
  Preview/Development, so checkout has no provider there. Missing provider
  capability is expected; ask for staging credentials rather than copying
  Production secrets into `.env.local` or Preview.
- Local `.env.local` is demo-mode tooling only and may be stale; never use it to
  judge production configuration.

Use Preview for screen, browser and staging-write checks. Smoke anything that
charges, uploads or syncs identities against Production only after the relevant
provider is configured there or in staging.

## Local parity check

For code checks without a server:

```bash
npm ci
npm run check        # typecheck + lint
npm test             # vitest
npm run db:check
npm run media:check
```

Only run `npm run build` or a local server when the task genuinely requires it;
the production build is verified by Vercel on every deployment.
