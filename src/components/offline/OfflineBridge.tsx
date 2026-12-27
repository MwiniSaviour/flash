"use client";

import { useEffect, useRef } from "react";

import { useSession } from "@/lib/auth/session";
import { clearOfflineSnapshot } from "@/lib/offline/snapshot";

const PRIVATE_CACHE_PREFIXES = ["scaldive-pages-", "scaldive-rsc-"];
const SESSION_MARKER_KEY = "scaldive.offline-session.v1";
const GUEST_MARKER = "guest";

function readMarker(): string | null {
  try {
    return window.localStorage.getItem(SESSION_MARKER_KEY);
  } catch {
    return null;
  }
}

function writeMarker(value: string): void {
  try {
    window.localStorage.setItem(SESSION_MARKER_KEY, value);
  } catch {
    /* storage unavailable — only affects cache hygiene across reloads */
  }
}

/**
 * Drops cached private surfaces (visited pages, RSC payloads, the bookings
 * snapshot) when the signed-in customer signs out or changes account.
 */
async function clearPrivateCaches(): Promise<void> {
  try {
    if ("serviceWorker" in navigator) {
      const registration = await navigator.serviceWorker.getRegistration();
      const worker = registration?.active ?? navigator.serviceWorker.controller;
      worker?.postMessage({ type: "CLEAR_PRIVATE_CACHES" });
    }
    if ("caches" in window) {
      const names = await caches.keys();
      const targets = names.filter((name) =>
        PRIVATE_CACHE_PREFIXES.some((prefix) => name.startsWith(prefix)),
      );
      await Promise.all(targets.map((name) => caches.delete(name)));
    }
  } catch (error) {
    console.error("[offline] could not clear private caches", error);
  }
}

/**
 * Mounted once in the root layout.
 *
 * Registers the offline service worker in production and removes device
 * copies of private data whenever the session ends or changes hands.
 */
export function OfflineBridge() {
  const { user, loading } = useSession();
  const userId = user?.id ?? null;
  const previousUserId = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    const register = () => {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch((error) => {
        console.error("[offline] service worker registration failed", error);
      });
    };

    if (document.readyState === "complete") {
      register();
      return;
    }
    window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);

  useEffect(() => {
    if (loading) return;
    const previous = previousUserId.current;
    previousUserId.current = userId;

    const marker = userId ?? GUEST_MARKER;
    const stored = readMarker();
    const inSessionChanged = previous !== undefined && previous !== userId;
    const storedChanged = stored !== null && stored !== marker;

    if (userId === null) clearOfflineSnapshot();
    if (inSessionChanged || storedChanged) void clearPrivateCaches();
    if (stored !== marker) writeMarker(marker);
  }, [userId, loading]);

  return null;
}
