import "server-only";

import { estimateMinutes, haversineKm, type GeoPoint } from "./geo";

const GEOCODER_URL = (
  process.env.GEOCODER_URL ??
  process.env.NEXT_PUBLIC_GEOCODER_URL ??
  "https://photon.komoot.io"
).replace(/\/+$/, "");

const DEFAULT_BIAS: GeoPoint = { lat: 10.0623, lng: -2.5054 };
const GEOCODER_TIMEOUT_MS = 6000;
const MIN_TRIP_DISTANCE_KM = 0.1;
const MAX_TRIP_DISTANCE_KM = 600;

const GHANA_BOUNDS = {
  minLat: 4,
  maxLat: 11.6,
  minLng: -3.6,
  maxLng: 1.6,
};

export type ResolvedTrip = {
  pickup: GeoPoint;
  dropoff: GeoPoint;
  distanceKm: number;
  durationMinutes: number;
};

export type TripResolution =
  | { ok: true; trip: ResolvedTrip }
  | { ok: false; error: string };

function validPoint(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return (
    lat >= GHANA_BOUNDS.minLat &&
    lat <= GHANA_BOUNDS.maxLat &&
    lng >= GHANA_BOUNDS.minLng &&
    lng <= GHANA_BOUNDS.maxLng
  );
}

async function geocodeAddress(address: string): Promise<GeoPoint | null> {
  const params = new URLSearchParams({
    q: address.trim(),
    limit: "1",
    lang: "en",
    lat: String(DEFAULT_BIAS.lat),
    lon: String(DEFAULT_BIAS.lng),
  });

  try {
    const response = await fetch(`${GEOCODER_URL}/api/?${params.toString()}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(GEOCODER_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!response.ok) return null;

    const body = (await response.json()) as {
      features?: { geometry?: { coordinates?: [number, number] } }[];
    };
    const coordinates = body.features?.[0]?.geometry?.coordinates;
    if (!coordinates || coordinates.length < 2) return null;

    const [lng, lat] = coordinates;
    if (!validPoint(lat, lng)) return null;
    return { lat, lng };
  } catch {
    return null;
  }
}

/**
 * Resolves both ends of a ride or parcel server-side. Client-supplied points
 * and distances are never used for pricing or dispatch locations.
 */
export async function resolveTripAddresses(input: {
  pickup: string;
  dropoff: string;
}): Promise<TripResolution> {
  const [pickup, dropoff] = await Promise.all([
    geocodeAddress(input.pickup),
    geocodeAddress(input.dropoff),
  ]);

  if (!pickup || !dropoff) {
    return {
      ok: false,
      error: "We could not find that pick-up or drop-off. Search and pick a matching address.",
    };
  }

  const distanceKm = Math.round(haversineKm(pickup, dropoff) * 10) / 10;
  if (distanceKm < MIN_TRIP_DISTANCE_KM) {
    return { ok: false, error: "Pick-up and drop-off are too close to price accurately." };
  }
  if (distanceKm > MAX_TRIP_DISTANCE_KM) {
    return { ok: false, error: "That trip is too far to book here." };
  }

  return {
    ok: true,
    trip: {
      pickup,
      dropoff,
      distanceKm,
      durationMinutes: estimateMinutes(distanceKm),
    },
  };
}
