# Offline experience for ScalDive (web + Capacitor shell)

Date: 2026-12-27
Status: approved by user ("yes code it")

## Problem

The shipped Capacitor app (`capacitor.config.ts` + `android/`) loads the deployed
Next.js app through `server.url` (`https://scaldive.scalmint.com`). When the
device has no connection, the WebView cannot load the page and shows its default
error screen (a black / blank page). There is no offline page, no way to reload
once the network returns, and no cached content (older bookings, tickets, pages).

`apps/mobile` (the older Vite bundle) already renders fixture content offline;
this work targets the shipped root shell and the web app it loads.

## Goals

1. A branded, self-contained offline page shown whenever the app cannot reach
   the network — including a cold start in the Capacitor shell.
2. A **Reload ScalDive** button that retries only when the network is reachable.
3. Automatic reconnection when connectivity returns (both in the offline page
   and in-app), with an honest "Back online — reconnecting…" state.
4. Older data remains visible offline instead of a black page:
   - visited pages render from cache via a service worker;
   - the offline page shows a "Saved on this device" snapshot of the customer's
     latest bookings with a last-saved timestamp.

## Design

### Visual direction

Warm-paper ground (`#f7f5f1`), ink type, one orange signal. Lock-up top-left;
status chip top-right (icon + word, never colour alone). The centrepiece is a
bespoke SVG built from the brand's five-bar pulse mark: the bars become a route
that breaks into a dashed line at a pulsing orange signal dot, with a map pin at
the far end. Headline "You're off the map for a moment." supporting copy,
primary **Reload ScalDive** button, live status line, then a "Saved on this
device" panel with the cached bookings. Responsive from 320px to desktop
(two-column at ≥ 900px), reduced-motion respected, 44px+ touch targets, AA
contrast from the existing tokens.

### Architecture

- `public/offline.html` — canonical self-contained offline experience (inline
  CSS/JS/SVG, zero external requests). Reads the snapshot from
  `localStorage["scaldive.offline-snapshot.v1"]`, probes
  `/api/offline/ping`, listens for `online`/`offline`, retries every 4s while
  visible, reloads automatically on success. In the Capacitor error page the
  bundled copy carries the app origin (`meta[name="scaldive-app-origin"]`) and
  navigates back to `https://scaldive.scalmint.com`; when served by the service
  worker under the app origin it reloads the original URL.
- `public/sw.js` — extended to a full offline service worker, keeping the
  existing push handlers:
  - **precache** `offline.html` + `icon.svg` in a protected shell cache;
  - **navigations**: network-first, cached HTML fallback, then `offline.html`;
  - **RSC requests**: network-first cached by path (ignoring `_rsc`) so Next
    client navigations to visited/prefetched routes work offline;
  - **static assets** (`/_next/static/`, `/assets/`, icons): cache-first;
  - private routes (`/admin`, `/dashboard`, `/api`, checkout, auth) are never
    cached; sizes are capped (FIFO trim, shell cache exempt);
  - message `CLEAR_PRIVATE_CACHES` drops page/RSC caches on sign-out.
- `src/lib/offline/snapshot.ts` — snapshot types + defensive read/write/clear
  helpers. Malformed saved state is never overwritten with empty data.
- `src/app/api/offline/ping/route.ts` — cheap public `204` probe.
- `src/app/api/offline/snapshot/route.ts` — authenticated snapshot of the latest
  bookings ledger (`listBookings`) + user name + `savedAt`; returns `401` when
  signed out and `503` when the ledger cannot be read (client then preserves
  the previous snapshot).
- `src/components/offline/`:
  - `OfflineBridge` — registers `/sw.js` in production, clears caches and
    snapshot when a signed-in user signs out, mounted in the root layout.
  - `OfflineSnapshotWriter` — fetches `/api/offline/snapshot` while online and
    writes it to localStorage; mounted in the app layout.
  - `OfflineBanner` — slim in-app "Offline — showing saved data" banner with a
    retry action; refreshes the router automatically when connectivity returns.
  - `OfflineScreen` — React version of the offline page used by
    `src/app/(app)/error.tsx` when the browser is offline.
  - `OfflineIllustration` — the shared pulse-to-route SVG.
- Capacitor: `server.errorPath: "offline.html"` in `capacitor.config.ts`;
  `scripts/build-mobile.mjs` copies `public/offline.html` into `out/` with the
  production origin injected; Android manifest adds `ACCESS_NETWORK_STATE`.
  Requires `npm run mobile:sync` (cap sync) to land in the native assets.

## Testing

- Vitest: snapshot helpers (round-trip, malformed preservation, clear) and the
  service worker (evaluated in a VM with mocked Cache Storage/fetch): online
  caching, offline navigation fallback, RSC cache ignoring `_rsc`, static
  cache-first, skipping non-GET/cross-origin/private routes, clear message,
  push handler intact; snapshot route auth/shape.
- Browser: production build, online load → SW ready → set offline → reload a
  visited page (older data) and an unvisited page (offline screen with saved
  snapshot) → Reload while offline → back online → automatic reconnect; plus
  the bundled `out/offline.html` simulating the Capacitor error page.
- Design review at 390px and 1440px; `npm run check`, `npm test`,
  `npm run build`, `npm run db:check`, `npm run media:check`.
