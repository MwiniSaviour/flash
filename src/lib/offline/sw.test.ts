import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

import { afterEach, describe, expect, it, vi } from "vitest";

const ORIGIN = "https://scaldive.scalmint.com";
const SW_SOURCE = fs.readFileSync(path.resolve(process.cwd(), "public/sw.js"), "utf8");

interface StoredRequestLike {
  url: string;
}

type FetchInput = string | StoredRequestLike;

interface WorkerRequest {
  url: string;
  method: string;
  mode: string;
  headers: Headers;
}

interface FetchEventLike {
  request: WorkerRequest;
  respondWith: (promise: Promise<Response>) => void;
  waitUntil: (promise: Promise<unknown>) => void;
}

interface WorkerEvent {
  waitUntil: (promise: Promise<unknown>) => void;
}

interface MessageEventLike extends WorkerEvent {
  data: unknown;
  ports?: { postMessage: (message: unknown) => void }[];
}

class FakeCache {
  entries = new Map<string, Response>();

  constructor(private readonly fetchImpl: (input: FetchInput) => Promise<Response>) {}

  private key(input: FetchInput): string {
    const raw = typeof input === "string" ? input : input.url;
    return new URL(raw, ORIGIN).toString();
  }

  async add(input: FetchInput): Promise<void> {
    const key = this.key(input);
    const response = await this.fetchImpl(key);
    if (!response.ok) throw new Error(`Could not cache ${key}`);
    this.entries.set(key, response.clone());
  }

  async put(input: FetchInput, response: Response): Promise<void> {
    this.entries.set(this.key(input), response.clone());
  }

  async match(
    input: FetchInput,
    options?: { ignoreSearch?: boolean },
  ): Promise<Response | undefined> {
    const key = this.key(input);
    if (options?.ignoreSearch) {
      const target = new URL(key);
      target.search = "";
      for (const [stored, response] of this.entries) {
        const storedUrl = new URL(stored);
        storedUrl.search = "";
        if (storedUrl.toString() === target.toString()) return response.clone();
      }
      return undefined;
    }
    const found = this.entries.get(key);
    return found ? found.clone() : undefined;
  }

  async keys(): Promise<StoredRequestLike[]> {
    return [...this.entries.keys()].map((url) => ({ url }));
  }

  async delete(input: FetchInput): Promise<boolean> {
    return this.entries.delete(this.key(input));
  }
}

function defaultResponse(url: URL, input: FetchInput): Response {
  if (url.pathname === "/offline.html") {
    return new Response("<!doctype html><html>offline-shell</html>", {
      status: 200,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }

  if (typeof input !== "string" && input.url) {
    const request = input as Partial<WorkerRequest>;
    const headers = request.headers;
    const isRsc = url.searchParams.has("_rsc") || headers?.get("RSC") === "1";
    if (request.mode === "navigate") {
      return new Response(`<html>page:${url.pathname}${url.search}</html>`, {
        status: 200,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
    if (isRsc) {
      return new Response(`rsc:${url.pathname}`, {
        status: 200,
        headers: { "content-type": "text/x-component" },
      });
    }
  }

  return new Response(`asset:${url.pathname}`, {
    status: 200,
    headers: { "content-type": "application/octet-stream" },
  });
}

function createWorker() {
  const listeners = new Map<string, ((event: unknown) => void)[]>();
  const cacheStore = new Map<string, FakeCache>();
  const fetched: string[] = [];
  let online = true;
  let responseFor: (url: URL, input: FetchInput) => Response = defaultResponse;

  const fetchMock = vi.fn(async (input: FetchInput): Promise<Response> => {
    const url = typeof input === "string" ? input : input.url;
    fetched.push(url);
    if (!online) throw new TypeError("Failed to fetch");
    return responseFor(new URL(url, ORIGIN), input);
  });

  const caches = {
    open: async (name: string): Promise<FakeCache> => {
      let cache = cacheStore.get(name);
      if (!cache) {
        cache = new FakeCache(fetchMock);
        cacheStore.set(name, cache);
      }
      return cache;
    },
    keys: async (): Promise<string[]> => [...cacheStore.keys()],
    delete: async (name: string): Promise<boolean> => cacheStore.delete(name),
  };

  const self = {
    location: new URL(`${ORIGIN}/sw.js`),
    addEventListener: (type: string, handler: (event: unknown) => void) => {
      const list = listeners.get(type) ?? [];
      list.push(handler);
      listeners.set(type, list);
    },
    skipWaiting: vi.fn(async () => undefined),
    clients: {
      claim: vi.fn(async () => undefined),
      matchAll: vi.fn(async () => [] as unknown[]),
      openWindow: vi.fn(async () => undefined),
    },
    registration: {
      showNotification: vi.fn(async () => undefined),
    },
  };

  const context = vm.createContext({
    self,
    caches,
    fetch: fetchMock,
    Response,
    URL,
    Headers,
    console,
    clients: self.clients,
  });
  vm.runInContext(SW_SOURCE, context, { filename: "public/sw.js" });

  function dispatch(type: string, event: unknown): void {
    for (const handler of listeners.get(type) ?? []) handler(event);
  }

  async function dispatchLifecycle(type: "install" | "activate"): Promise<void> {
    const waits: Promise<unknown>[] = [];
    dispatch(type, { waitUntil: (promise: Promise<unknown>) => waits.push(promise) });
    await Promise.all(waits);
  }

  async function dispatchFetch(request: WorkerRequest): Promise<Response | null> {
    const state: { responded: Promise<Response> | null } = { responded: null };
    const waits: Promise<unknown>[] = [];
    const event: FetchEventLike = {
      request,
      respondWith: (promise) => {
        state.responded = promise;
      },
      waitUntil: (promise) => {
        waits.push(promise);
      },
    };
    dispatch("fetch", event);
    await Promise.all(waits);
    return state.responded ? await state.responded : null;
  }

  async function dispatchMessage(
    data: unknown,
    ports: NonNullable<MessageEventLike["ports"]> = [],
  ): Promise<void> {
    const waits: Promise<unknown>[] = [];
    const event: MessageEventLike = {
      data,
      ports,
      waitUntil: (promise) => waits.push(promise),
    };
    dispatch("message", event);
    await Promise.all(waits);
  }

  async function dispatchPush(payload: unknown): Promise<void> {
    const waits: Promise<unknown>[] = [];
    dispatch("push", {
      data: { json: () => payload },
      waitUntil: (promise: Promise<unknown>) => waits.push(promise),
    });
    await Promise.all(waits);
  }

  function request(urlPath: string, init: Partial<WorkerRequest> = {}): WorkerRequest {
    return {
      url: new URL(urlPath, ORIGIN).toString(),
      method: "GET",
      mode: "cors",
      headers: new Headers(),
      ...init,
    };
  }

  return {
    self,
    caches,
    fetchMock,
    dispatchLifecycle,
    dispatchFetch,
    dispatchMessage,
    dispatchPush,
    setOnline: (value: boolean) => {
      online = value;
    },
    setResponder: (next: (url: URL, input: FetchInput) => Response) => {
      responseFor = next;
    },
    cacheNames: () => [...cacheStore.keys()],
    fetchCalls: () => fetched.length,
    navigation: (urlPath: string) => request(urlPath, { mode: "navigate" }),
    rsc: (urlPath: string) => request(urlPath, { headers: new Headers({ RSC: "1" }) }),
    asset: (urlPath: string) => request(urlPath),
    request,
  };
}

describe("service worker offline caching", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("precaches the offline shell on install and claims clients on activate", async () => {
    const worker = createWorker();

    await worker.dispatchLifecycle("install");

    expect(worker.self.skipWaiting).toHaveBeenCalled();
    const shell = await worker.caches.open("scaldive-shell-v1");
    const offline = await shell.match("/offline.html");
    expect(offline).toBeDefined();
    expect(await offline!.text()).toContain("offline-shell");
    expect(await shell.match("/icon.svg")).toBeDefined();

    await worker.caches.open("scaldive-pages-v0");
    await worker.caches.open("unrelated-cache");

    await worker.dispatchLifecycle("activate");

    expect(worker.self.clients.claim).toHaveBeenCalled();
    const names = worker.cacheNames();
    expect(names).not.toContain("scaldive-pages-v0");
    expect(names).toContain("unrelated-cache");
    expect(names).toContain("scaldive-shell-v1");
  });

  it("serves a visited page from cache when the network is gone", async () => {
    const worker = createWorker();

    const online = await worker.dispatchFetch(worker.navigation("/events"));
    expect(online?.status).toBe(200);
    expect(await online!.text()).toContain("page:/events");

    worker.setOnline(false);
    const offline = await worker.dispatchFetch(worker.navigation("/events"));
    expect(offline?.status).toBe(200);
    expect(await offline!.text()).toContain("page:/events");
  });

  it("falls back to the cached offline page for an unvisited route", async () => {
    const worker = createWorker();
    await worker.dispatchLifecycle("install");
    worker.setOnline(false);

    const response = await worker.dispatchFetch(worker.navigation("/bookings?tab=upcoming"));
    expect(await response!.text()).toContain("offline-shell");
  });

  it("returns a branded inline fallback when the shell cache is empty", async () => {
    const worker = createWorker();
    worker.setOnline(false);

    const response = await worker.dispatchFetch(worker.navigation("/events"));
    expect(response?.headers.get("content-type")).toContain("text/html");
    expect(await response!.text()).toContain("Reload ScalDive");
  });

  it("matches a cached page when only the query string differs", async () => {
    const worker = createWorker();
    await worker.dispatchFetch(worker.navigation("/events"));
    worker.setOnline(false);

    const response = await worker.dispatchFetch(worker.navigation("/events?sort=tonight"));
    expect(await response!.text()).toContain("page:/events");
  });

  it.each(["/admin", "/admin/banners", "/dashboard", "/dashboard/events", "/food/checkout", "/sign-in"])(
    "never caches the private route %s but still offers the offline page",
    async (privatePath) => {
      const worker = createWorker();
      await worker.dispatchLifecycle("install");

      const online = await worker.dispatchFetch(worker.navigation(privatePath));
      expect(await online!.text()).toContain(`page:${privatePath}`);

      const pages = await worker.caches.open("scaldive-pages-v1");
      expect(await pages.match(`${ORIGIN}${privatePath}`)).toBeUndefined();

      worker.setOnline(false);
      const offline = await worker.dispatchFetch(worker.navigation(privatePath));
      expect(await offline!.text()).toContain("offline-shell");
    },
  );

  it("caches RSC responses by path, ignoring the _rsc nonce", async () => {
    const worker = createWorker();

    const first = await worker.dispatchFetch(worker.rsc("/events?_rsc=abc123"));
    expect(await first!.text()).toBe("rsc:/events");

    worker.setOnline(false);
    const cached = await worker.dispatchFetch(worker.rsc("/events?_rsc=zzz999"));
    expect(cached?.status).toBe(200);
    expect(await cached!.text()).toBe("rsc:/events");

    const otherPath = await worker.dispatchFetch(worker.rsc("/profile?_rsc=zzz999"));
    expect(otherPath?.status).toBe(503);
  });

  it("does not intercept or store RSC responses for private routes", async () => {
    const worker = createWorker();

    const response = await worker.dispatchFetch(worker.rsc("/dashboard/events?_rsc=abc"));
    expect(response).toBeNull();
    expect(worker.fetchCalls()).toBe(0);

    const cache = await worker.caches.open("scaldive-rsc-v1");
    expect(await cache.match(`${ORIGIN}/dashboard/events`)).toBeUndefined();
  });

  it("serves static assets cache-first", async () => {
    const worker = createWorker();

    const first = await worker.dispatchFetch(worker.asset("/_next/static/chunks/app.js"));
    expect(await first!.text()).toBe("asset:/_next/static/chunks/app.js");
    expect(worker.fetchCalls()).toBe(1);

    const second = await worker.dispatchFetch(worker.asset("/_next/static/chunks/app.js"));
    expect(await second!.text()).toBe("asset:/_next/static/chunks/app.js");
    expect(worker.fetchCalls()).toBe(1);

    const image = await worker.dispatchFetch(worker.asset("/assets/images/event.jpg"));
    expect(await image!.text()).toBe("asset:/assets/images/event.jpg");
    expect(worker.fetchCalls()).toBe(2);

    worker.setOnline(false);
    const cachedImage = await worker.dispatchFetch(worker.asset("/assets/images/event.jpg"));
    expect(await cachedImage!.text()).toBe("asset:/assets/images/event.jpg");
    const cachedScript = await worker.dispatchFetch(worker.asset("/_next/static/chunks/app.js"));
    expect(await cachedScript!.text()).toBe("asset:/_next/static/chunks/app.js");
    expect(worker.fetchCalls()).toBe(2);
  });

  it("leaves non-GET, cross-origin, API and dev requests to the browser", async () => {
    const worker = createWorker();

    const bypassed = [
      worker.request("/events", { method: "POST" }),
      worker.request("https://res.cloudinary.com/demo/image/upload/a.jpg"),
      worker.request("/api/offline/ping?t=1"),
      worker.request("/_next/webpack-hmr"),
      worker.request("/__nextjs_original-stack-frame"),
    ];

    for (const request of bypassed) {
      await expect(worker.dispatchFetch(request)).resolves.toBeNull();
    }

    await expect(worker.dispatchFetch(worker.rsc("/admin/users?_rsc=1"))).resolves.toBeNull();
    expect(worker.fetchCalls()).toBe(0);
  });

  it("trims the oldest pages once the page cache is over its limit", async () => {
    const worker = createWorker();
    for (let index = 0; index < 27; index += 1) {
      await worker.dispatchFetch(worker.navigation(`/page-${index}`));
    }

    const pages = await worker.caches.open("scaldive-pages-v1");
    const keys = await pages.keys();
    expect(keys).toHaveLength(24);
    expect(keys.map((key) => new URL(key.url).pathname)).toEqual(
      Array.from({ length: 24 }, (_, index) => `/page-${index + 3}`),
    );
  });

  it("clears page and RSC caches on sign-out but keeps shell and static caches", async () => {
    const worker = createWorker();
    await worker.dispatchLifecycle("install");
    await worker.dispatchFetch(worker.navigation("/events"));
    await worker.dispatchFetch(worker.rsc("/events?_rsc=abc"));
    await worker.dispatchFetch(worker.asset("/_next/static/chunks/app.js"));

    const messages: unknown[] = [];
    await worker.dispatchMessage({ type: "CLEAR_PRIVATE_CACHES" }, [
      { postMessage: (message: unknown) => messages.push(message) },
    ]);

    expect(messages).toEqual([{ ok: true }]);
    const names = worker.cacheNames();
    expect(names).toContain("scaldive-shell-v1");
    expect(names).toContain("scaldive-static-v1");
    expect(names).not.toContain("scaldive-pages-v1");
    expect(names).not.toContain("scaldive-rsc-v1");
  });

  it("accepts the clear message as a plain string too", async () => {
    const worker = createWorker();
    await worker.dispatchFetch(worker.navigation("/events"));
    await worker.dispatchMessage("CLEAR_PRIVATE_CACHES");
    expect(worker.cacheNames()).not.toContain("scaldive-pages-v1");
  });

  it("shows ScalDive web-push notifications", async () => {
    const worker = createWorker();

    await worker.dispatchPush({
      title: "Ride confirmed",
      body: "Kojo is on the way",
      kind: "ride",
      url: "/rides/ride-1",
    });

    expect(worker.self.registration.showNotification).toHaveBeenCalledWith(
      "Ride confirmed",
      expect.objectContaining({
        body: "Kojo is on the way",
        tag: "scaldive-ride",
        data: { url: "/rides/ride-1" },
        icon: "/icon.svg",
        badge: "/icon.svg",
      }),
    );
  });

  it("shows Firebase-shaped push messages through the same handler", async () => {
    const worker = createWorker();

    await worker.dispatchPush({
      notification: { title: "Food is here", body: "Enjoy your meal" },
      data: { kind: "order", url: "/orders/order-2" },
    });

    expect(worker.self.registration.showNotification).toHaveBeenCalledWith(
      "Food is here",
      expect.objectContaining({
        body: "Enjoy your meal",
        tag: "scaldive-order",
        data: { url: "/orders/order-2" },
      }),
    );
  });

  it("falls back to safe push fields for an unreadable payload", async () => {
    const worker = createWorker();

    await worker.dispatchPush({});

    expect(worker.self.registration.showNotification).toHaveBeenCalledWith(
      "ScalDive",
      expect.objectContaining({
        body: "",
        tag: "scaldive-notification",
        data: { url: "/profile/notifications" },
      }),
    );
  });
});
