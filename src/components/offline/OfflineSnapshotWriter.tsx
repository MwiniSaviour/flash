"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

import { writeOfflineSnapshot } from "@/lib/offline/snapshot";

const MIN_INTERVAL_MS = 5000;

/**
 * Keeps the device snapshot of the latest bookings fresh while the customer
 * moves through the app online. A failed or unauthorised response never
 * touches the snapshot already on the device.
 */
export function OfflineSnapshotWriter() {
  const pathname = usePathname();
  const lastFetch = useRef(0);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    const capture = async (force: boolean) => {
      if (cancelled) return;
      if (typeof navigator === "undefined" || navigator.onLine === false) return;
      const now = Date.now();
      if (!force && now - lastFetch.current < MIN_INTERVAL_MS) return;
      lastFetch.current = now;

      try {
        const response = await fetch("/api/offline/snapshot", {
          method: "GET",
          cache: "no-store",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        });
        if (!response.ok || cancelled) return;
        const data: unknown = await response.json();
        if (cancelled) return;
        writeOfflineSnapshot(data);
      } catch {
        /* Offline or unavailable — keep the snapshot already on the device. */
      }
    };

    void capture(false);

    const onOnline = () => {
      lastFetch.current = 0;
      void capture(true);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void capture(false);
    };

    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      cancelled = true;
      controller.abort();
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [pathname]);

  return null;
}
