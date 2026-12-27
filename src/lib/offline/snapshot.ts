import type { Booking, BookingKind, BookingStatus } from "@/lib/flash/types";

/**
 * The offline snapshot.
 *
 * A small, user-scoped copy of the latest bookings kept on the device so the
 * offline page can show something familiar instead of an empty screen. It is
 * written only from a successful server response; malformed saved state is
 * never replaced with empty data.
 *
 * The key and shape are shared with `public/offline.html` (which cannot import
 * this module). Keep them in sync.
 */
export const OFFLINE_SNAPSHOT_KEY = "scaldive.offline-snapshot.v1";
export const OFFLINE_SNAPSHOT_QUARANTINE_KEY = "scaldive.offline-snapshot.v1.corrupt";
export const OFFLINE_SNAPSHOT_VERSION = 1 as const;
export const OFFLINE_SNAPSHOT_LIMIT = 6;

const BOOKING_KINDS: readonly BookingKind[] = ["ticket", "ride", "parcel", "order"];
const BOOKING_STATUSES: readonly BookingStatus[] = [
  "confirmed",
  "pending",
  "completed",
  "cancelled",
];

export interface OfflineSnapshotBooking {
  id: string;
  kind: BookingKind;
  title: string;
  subtitle: string;
  status: BookingStatus;
  when: string;
  reference: string;
  href: string;
}

export interface OfflineSnapshotUser {
  name: string;
}

export interface OfflineSnapshot {
  version: typeof OFFLINE_SNAPSHOT_VERSION;
  savedAt: string;
  user: OfflineSnapshotUser | null;
  bookings: OfflineSnapshotBooking[];
}

export type OfflineSnapshotParse =
  | { status: "empty" }
  | { status: "invalid" }
  | { status: "ok"; snapshot: OfflineSnapshot };

export type SnapshotStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function defaultStorage(): SnapshotStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeBooking(value: unknown): OfflineSnapshotBooking | null {
  if (!isRecord(value)) return null;
  const { id, kind, title, subtitle, status, when, reference, href } = value;

  if (typeof id !== "string" || !id.trim()) return null;
  if (typeof kind !== "string" || !BOOKING_KINDS.includes(kind as BookingKind)) return null;
  if (typeof title !== "string" || !title.trim()) return null;
  if (typeof subtitle !== "string") return null;
  if (typeof status !== "string" || !BOOKING_STATUSES.includes(status as BookingStatus)) {
    return null;
  }
  if (typeof when !== "string") return null;
  if (typeof reference !== "string") return null;
  if (typeof href !== "string" || !href.startsWith("/") || href.startsWith("//")) return null;

  return {
    id,
    kind: kind as BookingKind,
    title,
    subtitle,
    status: status as BookingStatus,
    when,
    reference,
    href,
  };
}

/** Validate and copy an untrusted snapshot value; null when anything is off. */
export function normalizeOfflineSnapshot(value: unknown): OfflineSnapshot | null {
  if (!isRecord(value)) return null;
  if (value.version !== OFFLINE_SNAPSHOT_VERSION) return null;
  if (typeof value.savedAt !== "string" || Number.isNaN(Date.parse(value.savedAt))) return null;

  let user: OfflineSnapshotUser | null = null;
  if (value.user !== null) {
    if (!isRecord(value.user) || typeof value.user.name !== "string") return null;
    user = { name: value.user.name };
  }

  if (!Array.isArray(value.bookings)) return null;
  const bookings: OfflineSnapshotBooking[] = [];
  for (const entry of value.bookings) {
    const booking = normalizeBooking(entry);
    if (!booking) return null;
    bookings.push(booking);
  }

  return {
    version: OFFLINE_SNAPSHOT_VERSION,
    savedAt: value.savedAt,
    user,
    bookings,
  };
}

export function parseOfflineSnapshot(raw: string | null): OfflineSnapshotParse {
  if (raw === null || raw === "") return { status: "empty" };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { status: "invalid" };
  }
  const snapshot = normalizeOfflineSnapshot(parsed);
  return snapshot ? { status: "ok", snapshot } : { status: "invalid" };
}

export function readOfflineSnapshot(
  storage: SnapshotStorage | null = defaultStorage(),
): OfflineSnapshot | null {
  if (!storage) return null;
  try {
    const result = parseOfflineSnapshot(storage.getItem(OFFLINE_SNAPSHOT_KEY));
    return result.status === "ok" ? result.snapshot : null;
  } catch {
    return null;
  }
}

/**
 * Persist a snapshot. Returns false and leaves storage untouched when the
 * value is invalid, when storage is unavailable, or when a corrupt record
 * would have to be replaced by an empty snapshot. A corrupt record is copied
 * to the quarantine key before a non-empty snapshot replaces it.
 */
export function writeOfflineSnapshot(
  value: unknown,
  storage: SnapshotStorage | null = defaultStorage(),
): boolean {
  if (!storage) return false;
  const snapshot = normalizeOfflineSnapshot(value);
  if (!snapshot) return false;

  try {
    const raw = storage.getItem(OFFLINE_SNAPSHOT_KEY);
    const existing = parseOfflineSnapshot(raw);
    if (existing.status === "invalid") {
      if (raw !== null && storage.getItem(OFFLINE_SNAPSHOT_QUARANTINE_KEY) === null) {
        storage.setItem(OFFLINE_SNAPSHOT_QUARANTINE_KEY, raw);
      }
      if (snapshot.bookings.length === 0) return false;
    }
    storage.setItem(OFFLINE_SNAPSHOT_KEY, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

export function clearOfflineSnapshot(
  storage: SnapshotStorage | null = defaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.removeItem(OFFLINE_SNAPSHOT_KEY);
    storage.removeItem(OFFLINE_SNAPSHOT_QUARANTINE_KEY);
  } catch {
    /* storage unavailable — nothing to clear */
  }
}

/** Build the device snapshot from the signed-in customer's bookings ledger. */
export function buildOfflineSnapshot(
  bookings: readonly Booking[],
  user: OfflineSnapshotUser | null,
  savedAt: Date = new Date(),
): OfflineSnapshot {
  return {
    version: OFFLINE_SNAPSHOT_VERSION,
    savedAt: savedAt.toISOString(),
    user: user && user.name.trim() ? { name: user.name.trim() } : null,
    bookings: bookings.slice(0, OFFLINE_SNAPSHOT_LIMIT).map((booking) => ({
      id: booking.id,
      kind: booking.kind,
      title: booking.title,
      subtitle: booking.subtitle,
      status: booking.status,
      when: booking.when,
      reference: booking.reference,
      href: booking.href,
    })),
  };
}
