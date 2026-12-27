"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { Icon, type IconName } from "@/components/flash/Icon";
import { OFFLINE_PROBE_INTERVAL_MS, pingScalDive } from "@/lib/offline/ping";
import {
  OFFLINE_SNAPSHOT_KEY,
  readOfflineSnapshot,
  type OfflineSnapshot,
  type OfflineSnapshotBooking,
} from "@/lib/offline/snapshot";

import { OfflineIllustration } from "./OfflineIllustration";

type Phase = "offline" | "checking" | "online";

const STATE_COPY: Record<Phase, string> = {
  offline: "No connection — we'll reconnect automatically when you're back online.",
  checking: "Checking for a signal…",
  online: "Back online — reconnecting you now…",
};

const CHIP_COPY: Record<Phase, string> = {
  offline: "Offline",
  checking: "Checking",
  online: "Online",
};

const CHIP_STYLES: Record<Phase, string> = {
  offline: "bg-warning-soft text-warning",
  checking: "bg-paper-deep text-ink-soft",
  online: "bg-success-soft text-success-ink",
};

const CHIP_ICONS: Record<Phase, IconName> = {
  offline: "offline",
  checking: "refresh",
  online: "check-circle",
};

const DOT_STYLES: Record<Phase, string> = {
  offline: "bg-warning",
  checking: "animate-pulse bg-muted-soft",
  online: "bg-success",
};

const KIND_LABELS: Record<OfflineSnapshotBooking["kind"], string> = {
  ticket: "Ticket",
  ride: "Ride",
  parcel: "Parcel",
  order: "Order",
};

const STATUS_META: Record<
  OfflineSnapshotBooking["status"],
  { label: string; className: string; icon: IconName }
> = {
  confirmed: {
    label: "Confirmed",
    className: "bg-success-soft text-success-ink",
    icon: "check-circle",
  },
  pending: { label: "Pending", className: "bg-warning-soft text-warning", icon: "clock" },
  completed: { label: "Completed", className: "bg-paper-deep text-ink-soft", icon: "check" },
  cancelled: { label: "Cancelled", className: "bg-danger-soft text-danger", icon: "close" },
};

const SAVED_LIMIT = 3;
const RECONNECT_DELAY_MS = 600;

function formatSavedAt(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const now = new Date();
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();
  const time = new Intl.DateTimeFormat(undefined, {
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
  if (sameDay) return `today, ${time}`;
  const day = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" }).format(date);
  return `${day}, ${time}`;
}

function formatWhen(value: string): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" }).format(date);
}

function subscribeToSnapshot(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === OFFLINE_SNAPSHOT_KEY) onStoreChange();
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

let clientSnapshotCache: { raw: string | null; snapshot: OfflineSnapshot | null } | null = null;

function readClientSnapshot(): OfflineSnapshot | null {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(OFFLINE_SNAPSHOT_KEY);
  } catch {
    return null;
  }
  if (clientSnapshotCache && clientSnapshotCache.raw === raw) {
    return clientSnapshotCache.snapshot;
  }
  const snapshot = readOfflineSnapshot();
  clientSnapshotCache = { raw, snapshot };
  return snapshot;
}

function getServerSnapshot(): OfflineSnapshot | null {
  return null;
}

/**
 * The in-app offline screen.
 *
 * Shown by the route error boundary when the browser is offline. It mirrors
 * `public/offline.html` but lives in the product shell, reads the same device
 * snapshot, probes while visible and reloads itself once ScalDive answers
 * again.
 */
export function OfflineScreen() {
  const [phase, setPhase] = useState<Phase>("checking");
  const [message, setMessage] = useState<string | undefined>(undefined);
  const snapshot = useSyncExternalStore(subscribeToSnapshot, readClientSnapshot, getServerSnapshot);

  const mountedRef = useRef(false);
  const completedRef = useRef(false);
  const probingRef = useRef(false);

  const connect = useCallback(() => {
    if (completedRef.current || !mountedRef.current) return;
    completedRef.current = true;
    probingRef.current = false;
    setPhase("online");
    setMessage(STATE_COPY.online);
    window.setTimeout(() => window.location.reload(), RECONNECT_DELAY_MS);
  }, []);

  useEffect(() => {
    mountedRef.current = true;

    let cancelled = false;
    let loopTimer: number | null = null;
    let bootTimer: number | null = null;
    const controller = new AbortController();

    const clearLoop = () => {
      if (loopTimer !== null) {
        window.clearTimeout(loopTimer);
        loopTimer = null;
      }
    };

    const schedule = (delay: number) => {
      if (cancelled || completedRef.current) return;
      clearLoop();
      loopTimer = window.setTimeout(() => {
        loopTimer = null;
        if (cancelled || completedRef.current) return;
        if (document.visibilityState === "visible") void backgroundProbe();
        else schedule(OFFLINE_PROBE_INTERVAL_MS);
      }, delay);
    };

    const backgroundProbe = async () => {
      if (cancelled || completedRef.current) return;
      if (probingRef.current) {
        schedule(OFFLINE_PROBE_INTERVAL_MS);
        return;
      }
      probingRef.current = true;
      const reachable = await pingScalDive({ signal: controller.signal });
      probingRef.current = false;
      if (cancelled || completedRef.current) return;
      if (reachable) {
        connect();
        return;
      }
      setPhase("offline");
      setMessage(STATE_COPY.offline);
      schedule(OFFLINE_PROBE_INTERVAL_MS);
    };

    const onOnline = () => {
      if (cancelled || completedRef.current) return;
      clearLoop();
      setPhase("checking");
      setMessage(STATE_COPY.checking);
      void backgroundProbe();
    };

    const onOffline = () => {
      if (cancelled || completedRef.current) return;
      setPhase("offline");
      setMessage(STATE_COPY.offline);
    };

    const onVisibility = () => {
      if (cancelled || completedRef.current || document.visibilityState !== "visible") return;
      clearLoop();
      void backgroundProbe();
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVisibility);

    bootTimer = window.setTimeout(() => {
      bootTimer = null;
      if (cancelled || completedRef.current) return;
      if (navigator.onLine === false) {
        setPhase("offline");
        setMessage(STATE_COPY.offline);
        schedule(OFFLINE_PROBE_INTERVAL_MS);
      } else {
        void backgroundProbe();
      }
    }, 0);

    return () => {
      mountedRef.current = false;
      cancelled = true;
      clearLoop();
      if (bootTimer !== null) window.clearTimeout(bootTimer);
      controller.abort();
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [connect]);

  const handleReload = async () => {
    if (completedRef.current) {
      window.location.reload();
      return;
    }
    if (probingRef.current) return;
    probingRef.current = true;
    setPhase("checking");
    setMessage(STATE_COPY.checking);

    const reachable = await pingScalDive();
    probingRef.current = false;
    if (completedRef.current || !mountedRef.current) return;
    if (!reachable) {
      setPhase("offline");
      setMessage("Still offline — we'll keep trying in the background.");
      return;
    }
    connect();
  };

  const savedLabel = snapshot ? formatSavedAt(snapshot.savedAt) : "";
  const savedBookings = snapshot ? snapshot.bookings.slice(0, SAVED_LIMIT) : [];

  return (
    <section
      aria-labelledby="offline-heading"
      className="relative isolate overflow-hidden px-5 pt-6 pb-10"
    >
      <div aria-hidden="true" className="offline-dots pointer-events-none absolute inset-0 -z-10" />

      <div className="mx-auto max-w-[560px]">
        <div className="flex items-center justify-between gap-3">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[12px] font-bold leading-none ${CHIP_STYLES[phase]}`}
          >
            <Icon
              name={CHIP_ICONS[phase]}
              size={14}
              className={phase === "checking" ? "animate-spin" : undefined}
            />
            {CHIP_COPY[phase]}
          </span>
        </div>

        <OfflineIllustration className="offline-art mx-auto mt-2 w-full max-w-[320px]" />

        <h1
          id="offline-heading"
          className="mt-2 text-balance text-[clamp(30px,7.4vw,42px)] font-extrabold leading-[1.04] tracking-[-0.035em] text-ink"
        >
          You&apos;re <span className="text-brand-ink">off the map</span> for a moment.
        </h1>

        <p className="mt-3.5 max-w-[42ch] text-[15px] leading-relaxed text-muted">
          ScalDive needs a connection to bring you live rides, orders and tickets. Everything you
          saved earlier is still right here, safe on this device.
        </p>

        <div className="mt-5 flex flex-col items-start gap-3">
          <button
            type="button"
            onClick={() => void handleReload()}
            aria-busy={phase === "checking"}
            className="inline-flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-[14px] bg-brand-solid px-5 text-[15px] font-bold tracking-[-0.01em] text-white shadow-brand transition hover:bg-brand-solid-hover active:translate-y-px active:bg-brand-solid-pressed disabled:opacity-90 min-[420px]:w-auto"
          >
            <Icon
              name="refresh"
              size={18}
              className={phase === "checking" ? "animate-spin" : undefined}
            />
            {phase === "online" ? "Reconnecting…" : "Reload ScalDive"}
          </button>

          <p
            role="status"
            aria-live="polite"
            className={`flex items-start gap-2 text-[12.5px] leading-snug ${
              phase === "online" ? "font-semibold text-success-ink" : "text-muted"
            }`}
          >
            <span
              aria-hidden="true"
              className={`mt-[5px] h-[7px] w-[7px] shrink-0 rounded-full ${DOT_STYLES[phase]}`}
            />
            <span>{message ?? STATE_COPY[phase]}</span>
          </p>
        </div>

        <section
          aria-labelledby="offline-saved-heading"
          className="mt-7 overflow-hidden rounded-[20px] border border-line bg-surface shadow-card"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-3.5 gap-y-1 px-4 pt-4 pb-2">
            <h2 id="offline-saved-heading" className="text-[13px] font-bold text-ink">
              Saved on this device
            </h2>
            {savedLabel ? (
              <span className="text-[12px] tabular-nums text-muted">
                Last saved {savedLabel}
              </span>
            ) : null}
          </div>

          {savedBookings.length > 0 ? (
            <ul className="px-4 pb-1">
              {savedBookings.map((booking) => (
                <SavedBookingRow key={booking.id} booking={booking} />
              ))}
            </ul>
          ) : (
            <p className="flex items-start gap-2.5 px-4 pb-4 text-[13px] leading-relaxed text-muted">
              <Icon name="clock" size={16} className="mt-0.5 shrink-0 text-muted-soft" />
              <span>
                {snapshot
                  ? "No bookings were saved on this device yet."
                  : "Nothing saved yet. When you're online, your latest bookings will appear here."}
              </span>
            </p>
          )}
        </section>

        <p className="mt-4 text-[11.5px] leading-snug text-muted-soft">
          Your saved data stays on this device.
        </p>
      </div>
    </section>
  );
}

function SavedBookingRow({ booking }: { booking: OfflineSnapshotBooking }) {
  const status = STATUS_META[booking.status];
  const meta = [
    KIND_LABELS[booking.kind],
    booking.reference,
    formatWhen(booking.when),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className="flex items-start justify-between gap-3.5 border-t border-line py-3">
      <div className="min-w-0">
        <p className="text-[14px] font-semibold leading-snug tracking-[-0.01em] text-ink">
          {booking.title}
        </p>
        {booking.subtitle ? (
          <p className="mt-0.5 text-[12.5px] leading-snug text-muted">{booking.subtitle}</p>
        ) : null}
        {meta ? (
          <p className="mt-1 text-[11.5px] leading-snug tabular-nums text-muted-soft">{meta}</p>
        ) : null}
      </div>
      <span
        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[11px] font-bold leading-none ${status.className}`}
      >
        <Icon name={status.icon} size={11} />
        {status.label}
      </span>
    </li>
  );
}
