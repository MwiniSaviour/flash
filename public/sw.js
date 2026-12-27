/**
 * ScalDive service worker.
 *
 * Two jobs:
 *   1. keep the installed app usable without a connection — shell fallback,
 *      visited pages, RSC payloads and static assets;
 *   2. deliver web push notifications.
 *
 * Caching policy:
 *   - navigations: network-first, saved page, then the cached offline page;
 *   - RSC requests: network-first keyed by path (ignoring `_rsc`), so client
 *     navigations to visited routes still work offline;
 *   - static assets (`/_next/static/`, `/assets/`, icons): cache-first;
 *   - private routes (`/admin`, `/dashboard`, `/api`, checkout, auth) are
 *     never stored; sign-in state clears the page/RSC caches.
 *
 * Bump SW_VERSION whenever the caching rules change.
 */
const SW_VERSION = "v1";
const CACHE_PREFIX = "scaldive-";
const SHELL_CACHE = `${CACHE_PREFIX}shell-${SW_VERSION}`;
const PAGE_CACHE = `${CACHE_PREFIX}pages-${SW_VERSION}`;
const RSC_CACHE = `${CACHE_PREFIX}rsc-${SW_VERSION}`;
const STATIC_CACHE = `${CACHE_PREFIX}static-${SW_VERSION}`;
const OWN_CACHES = [SHELL_CACHE, PAGE_CACHE, RSC_CACHE, STATIC_CACHE];
const PRIVATE_CACHES = [PAGE_CACHE, RSC_CACHE];

const SHELL_ASSETS = ["/offline.html", "/icon.svg"];
const OFFLINE_PATH = "/offline.html";
const PAGE_LIMIT = 24;
const RSC_LIMIT = 48;
const STATIC_LIMIT = 120;

const PRIVATE_PREFIXES = ["/admin", "/dashboard", "/api", "/sign-in", "/sign-up"];
const PRIVATE_SEGMENTS = ["checkout"];

const FALLBACK_HTML = `<!doctype html>
<html lang="en-GH">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#f7f5f1" />
    <title>You're offline · ScalDive</title>
    <style>
      body {
        margin: 0;
        min-height: 100dvh;
        display: grid;
        place-items: center;
        padding: 24px;
        background: #f7f5f1;
        color: #14120f;
        font-family: "Inter Variable", Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
        text-align: center;
      }
      h1 { margin: 0 0 8px; font-size: 24px; letter-spacing: -0.03em; }
      p { margin: 0 0 20px; max-width: 34ch; color: #6c665f; line-height: 1.55; font-size: 14px; }
      button {
        min-height: 48px;
        padding: 0 20px;
        border: 0;
        border-radius: 12px;
        background: #d63f08;
        color: #fff;
        font: inherit;
        font-weight: 700;
        cursor: pointer;
      }
    </style>
  </head>
  <body>
    <main>
      <h1>You're offline</h1>
      <p>ScalDive needs a connection to load this page. The app will reconnect automatically when you're back online.</p>
      <button type="button" onclick="location.reload()">Reload ScalDive</button>
    </main>
  </body>
</html>`;

function isPrivatePath(pathname) {
  if (
    PRIVATE_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    )
  ) {
    return true;
  }
  return pathname
    .split("/")
    .filter(Boolean)
    .some((segment) => PRIVATE_SEGMENTS.includes(segment));
}

function isDevRequest(pathname) {
  return (
    pathname.startsWith("/_next/webpack-hmr") ||
    pathname.startsWith("/_next/static/development") ||
    pathname.startsWith("/__nextjs")
  );
}

function isStaticAsset(pathname) {
  return (
    pathname.startsWith("/_next/static/") ||
    pathname.startsWith("/assets/") ||
    pathname === "/icon.svg" ||
    pathname === "/favicon.ico" ||
    pathname === "/og-image.png" ||
    pathname === "/manifest.webmanifest"
  );
}

function isRscRequest(request, url) {
  return url.searchParams.has("_rsc") || request.headers.get("RSC") === "1";
}

function rscCacheKey(url) {
  const key = new URL(url.toString());
  key.searchParams.delete("_rsc");
  key.hash = "";
  return key.toString();
}

function isCacheable(response) {
  return Boolean(
    response &&
      response.status === 200 &&
      response.ok &&
      !response.redirected &&
      response.type !== "opaque",
  );
}

async function trimCache(cacheName, limit) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= limit) return;
  const excess = keys.slice(0, keys.length - limit);
  await Promise.all(excess.map((key) => cache.delete(key)));
}

async function offlineResponse() {
  try {
    const shell = await caches.open(SHELL_CACHE);
    const cached = await shell.match(OFFLINE_PATH);
    if (cached) return cached;
  } catch {
    /* fall through to the inline document */
  }
  return new Response(FALLBACK_HTML, {
    status: 200,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

/* -------------------------------------------------------------------------- */
/* Offline caching                                                            */
/* -------------------------------------------------------------------------- */

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        Promise.all(
          SHELL_ASSETS.map((asset) =>
            cache.add(asset).catch(() => undefined),
          ),
        ),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && !OWN_CACHES.includes(key))
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

function handleNavigation(event, request, cacheable) {
  const pageKey = request.url;
  const network = fetch(request).then((response) => {
    const copy = cacheable && isCacheable(response) ? response.clone() : null;
    return { response, copy };
  });

  const writes = network
    .then(async ({ copy }) => {
      if (!copy) return;
      const cache = await caches.open(PAGE_CACHE);
      await cache.put(pageKey, copy);
      await trimCache(PAGE_CACHE, PAGE_LIMIT);
    })
    .catch(() => undefined);
  event.waitUntil(writes);

  event.respondWith(
    network.then(({ response }) => response).catch(async () => {
      if (cacheable) {
        try {
          const cache = await caches.open(PAGE_CACHE);
          const cached =
            (await cache.match(pageKey)) ||
            (await cache.match(pageKey, { ignoreSearch: true }));
          if (cached) return cached;
        } catch {
          /* fall through to the offline page */
        }
      }
      return offlineResponse();
    }),
  );
}

function handleRsc(event, request, url) {
  const key = rscCacheKey(url);
  const network = fetch(request).then((response) => {
    const copy = isCacheable(response) ? response.clone() : null;
    return { response, copy };
  });

  const writes = network
    .then(async ({ copy }) => {
      if (!copy) return;
      const cache = await caches.open(RSC_CACHE);
      await cache.put(key, copy);
      await trimCache(RSC_CACHE, RSC_LIMIT);
    })
    .catch(() => undefined);
  event.waitUntil(writes);

  event.respondWith(
    network.then(({ response }) => response).catch(async () => {
      try {
        const cache = await caches.open(RSC_CACHE);
        const cached = await cache.match(key);
        if (cached) return cached;
      } catch {
        /* fall through */
      }
      return new Response("Offline", {
        status: 503,
        headers: {
          "content-type": "text/plain; charset=utf-8",
          "cache-control": "no-store",
        },
      });
    }),
  );
}

function handleStatic(event, request) {
  const cacheReady = caches.open(STATIC_CACHE);
  const lookup = cacheReady.then((cache) => cache.match(request));
  const network = lookup.then((cached) => {
    if (cached) return { cached };
    return fetch(request).then((response) => {
      const copy = isCacheable(response) ? response.clone() : null;
      return { response, copy };
    });
  });

  const writes = network
    .then(async ({ copy }) => {
      if (!copy) return;
      const cache = await cacheReady;
      await cache.put(request, copy);
      await trimCache(STATIC_CACHE, STATIC_LIMIT);
    })
    .catch(() => undefined);
  event.waitUntil(writes);

  event.respondWith(network.then(({ cached, response }) => cached || response));
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (isDevRequest(url.pathname)) return;
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    handleNavigation(event, request, !isPrivatePath(url.pathname));
    return;
  }

  if (isPrivatePath(url.pathname)) return;

  if (isRscRequest(request, url)) {
    handleRsc(event, request, url);
    return;
  }

  if (isStaticAsset(url.pathname)) {
    handleStatic(event, request);
  }
});

self.addEventListener("message", (event) => {
  const data = event.data;
  const type = typeof data === "string" ? data : data && data.type;

  if (type === "CLEAR_PRIVATE_CACHES") {
    event.waitUntil(
      Promise.all(PRIVATE_CACHES.map((name) => caches.delete(name))).then(() => {
        const port = event.ports && event.ports[0];
        if (port) port.postMessage({ ok: true });
      }),
    );
    return;
  }

  if (type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

/* -------------------------------------------------------------------------- */
/* Push notifications                                                         */
/* -------------------------------------------------------------------------- */

/**
 * Normalise the two push shapes ScalDive receives: the server's own web-push
 * payload (`{ title, body, kind, url }`) and Firebase's wire shape
 * (`{ notification: { title, body }, data: { kind, url } }`).
 */
function pushCopy(raw) {
  const payload = raw && typeof raw === "object" ? raw : {};
  const notification =
    payload.notification && typeof payload.notification === "object"
      ? payload.notification
      : {};
  let nested = payload.data && typeof payload.data === "object" ? payload.data : {};
  if (typeof payload.data === "string") {
    try {
      nested = JSON.parse(payload.data);
    } catch {
      nested = {};
    }
  }

  return {
    title: notification.title || payload.title || nested.title || "ScalDive",
    body: notification.body || payload.body || nested.body || "",
    kind: payload.kind || nested.kind || "notification",
    url: notification.click_action || payload.url || nested.url || "/profile/notifications",
  };
}

self.addEventListener("push", (event) => {
  let raw = {};
  try {
    raw = event.data ? event.data.json() : {};
  } catch {
    raw = {};
  }
  const copy = pushCopy(raw);
  event.waitUntil(
    self.registration.showNotification(copy.title, {
      body: copy.body,
      tag: `scaldive-${copy.kind}`,
      data: { url: copy.url },
      icon: "/icon.svg",
      badge: "/icon.svg",
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/profile/notifications";
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const existing = windows.find((window) => new URL(window.url).origin === self.location.origin);
      if (existing) {
        existing.navigate(url);
        return existing.focus();
      }
      return clients.openWindow(url);
    }),
  );
});
