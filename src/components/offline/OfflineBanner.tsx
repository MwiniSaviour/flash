"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { Icon } from "@/components/flash/Icon";
import { OFFLINE_PROBE_INTERVAL_MS, pingScalDive } from "@/lib/offline/ping";

/**
 * The in-app offline strip.
 *
 * Shows above the page whenever connectivity is lost, checks the truth with
 * the ping endpoint (navigator.onLine alone can lie, particularly when a
 * cached page is served by the service worker), and refreshes the route as
 * soon as the connection returns.
 */
export function OfflineBanner() {
  const router = useRouter();
  const [offline, setOffline] = useState(false);
  const [checking, setChecking] = useState(false);
  const offlineRef = useRef(offline);
  const mountedRef = useRef(false);
  const probingRef = useRef(false);

  const markOffline = useCallback(() => {
    offlineRef.current = true;
    if (mountedRef.current) setOffline(true);
  }, []);

  const reconnect = useCallback(() => {
    offlineRef.current = false;
    if (!mountedRef.current) return;
    setOffline(false);
    router.refresh();
  }, [router]);

  const probe = useCallback(
    async (userInitiated = false) => {
      if (probingRef.current) return;
      probingRef.current = true;
      if (userInitiated) setChecking(true);
      const reachable = await pingScalDive();
      probingRef.current = false;
      if (!mountedRef.current) return;
      if (userInitiated) setChecking(false);
      if (reachable) {
        if (offlineRef.current) reconnect();
      } else {
        markOffline();
      }
    },
    [markOffline, reconnect],
  );

  useEffect(() => {
    mountedRef.current = true;
    const onOffline = () => markOffline();
    const onOnline = () => void probe();

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    const bootTimer = window.setTimeout(() => {
      if (!mountedRef.current) return;
      if (navigator.onLine === false) markOffline();
      else void probe();
    }, 0);

    return () => {
      mountedRef.current = false;
      window.clearTimeout(bootTimer);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [markOffline, probe]);

  useEffect(() => {
    if (!offline) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void probe();
    }, OFFLINE_PROBE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [offline, probe]);

  if (!offline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-warning/25 bg-warning-soft px-4 py-2 text-ink lg:top-16 lg:px-6"
    >
      <p className="flex min-w-0 items-center gap-2 text-[12.5px] font-semibold leading-snug">
        <Icon name="offline" size={15} className="shrink-0 text-warning" />
        <span className="truncate">Offline — showing saved data</span>
      </p>
      <button
        type="button"
        onClick={() => void probe(true)}
        disabled={checking}
        aria-busy={checking}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-surface/70 px-3 py-1.5 text-[12px] font-bold text-ink ring-1 ring-warning/25 ring-inset transition hover:bg-surface active:bg-surface-2 disabled:opacity-70"
      >
        <Icon name="refresh" size={13} className={checking ? "animate-spin" : undefined} />
        {checking ? "Checking…" : "Retry"}
      </button>
    </div>
  );
}
