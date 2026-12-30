"use client";

import { useEffect, useState } from "react";

import { quoteTrip } from "@/lib/flash/actions";

export type TripQuote =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; distanceKm: number; durationMinutes: number }
  | { status: "error"; error: string };

type StoredQuote =
  | { pickup: string; dropoff: string; status: "ready"; distanceKm: number; durationMinutes: number }
  | { pickup: string; dropoff: string; status: "error"; error: string };

const QUOTE_DEBOUNCE_MS = 250;

export function useTripQuote(pickup: string, dropoff: string): TripQuote {
  const from = pickup.trim();
  const to = dropoff.trim();
  const [stored, setStored] = useState<StoredQuote | null>(null);

  useEffect(() => {
    if (!from || !to) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      quoteTrip({ pickup: from, dropoff: to })
        .then((result) => {
          if (cancelled) return;
          setStored(
            result.ok
              ? {
                  pickup: from,
                  dropoff: to,
                  status: "ready",
                  distanceKm: result.data.distanceKm,
                  durationMinutes: result.data.durationMinutes,
                }
              : { pickup: from, dropoff: to, status: "error", error: result.error },
          );
        })
        .catch(() => {
          if (cancelled) return;
          setStored({
            pickup: from,
            dropoff: to,
            status: "error",
            error: "We could not price that route. Check the addresses and try again.",
          });
        });
    }, QUOTE_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [from, to]);

  if (!from || !to) return { status: "idle" };
  if (stored && stored.pickup === from && stored.dropoff === to) {
    return stored.status === "ready"
      ? {
          status: "ready",
          distanceKm: stored.distanceKm,
          durationMinutes: stored.durationMinutes,
        }
      : { status: "error", error: stored.error };
  }
  return { status: "loading" };
}
