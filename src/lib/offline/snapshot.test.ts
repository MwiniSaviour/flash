import { describe, expect, it } from "vitest";

import type { Booking } from "@/lib/flash/types";
import {
  OFFLINE_SNAPSHOT_KEY,
  OFFLINE_SNAPSHOT_LIMIT,
  OFFLINE_SNAPSHOT_QUARANTINE_KEY,
  buildOfflineSnapshot,
  clearOfflineSnapshot,
  parseOfflineSnapshot,
  readOfflineSnapshot,
  writeOfflineSnapshot,
  type OfflineSnapshot,
  type SnapshotStorage,
} from "./snapshot";

function memoryStorage(initial: Record<string, string> = {}): SnapshotStorage & {
  entries: Map<string, string>;
} {
  const entries = new Map(Object.entries(initial));
  return {
    entries,
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => {
      entries.set(key, value);
    },
    removeItem: (key) => {
      entries.delete(key);
    },
  };
}

function booking(index: number): Booking {
  return {
    id: `booking-${index}`,
    kind: index % 2 === 0 ? "ticket" : "ride",
    title: `Booking ${index}`,
    subtitle: `Subtitle ${index}`,
    status: "confirmed",
    when: "2026-12-31T20:00:00.000Z",
    price: 50 + index,
    reference: `REF-${index}`,
    image: { src: "/assets/images/event.jpg", alt: "An event" },
    details: ["Private detail"],
    href: `/tickets/booking-${index}`,
  };
}

function validSnapshot(overrides: Partial<OfflineSnapshot> = {}): OfflineSnapshot {
  return {
    ...buildOfflineSnapshot([booking(1)], { name: "Saviour Mwini" }, new Date("2026-12-27T12:00:00Z")),
    ...overrides,
  };
}

describe("offline snapshot", () => {
  it("builds a display-only snapshot from bookings, capped and without private extras", () => {
    const bookings = Array.from({ length: OFFLINE_SNAPSHOT_LIMIT + 3 }, (_, i) => booking(i));
    const snapshot = buildOfflineSnapshot(
      bookings,
      { name: "  Saviour Mwini  " },
      new Date("2026-12-27T12:00:00Z"),
    );

    expect(snapshot.version).toBe(1);
    expect(snapshot.savedAt).toBe("2026-12-27T12:00:00.000Z");
    expect(snapshot.user).toEqual({ name: "Saviour Mwini" });
    expect(snapshot.bookings).toHaveLength(OFFLINE_SNAPSHOT_LIMIT);
    expect(snapshot.bookings[0]).toEqual({
      id: "booking-0",
      kind: "ticket",
      title: "Booking 0",
      subtitle: "Subtitle 0",
      status: "confirmed",
      when: "2026-12-31T20:00:00.000Z",
      reference: "REF-0",
      href: "/tickets/booking-0",
    });
    expect(snapshot.bookings[0]).not.toHaveProperty("price");
    expect(snapshot.bookings[0]).not.toHaveProperty("details");
    expect(snapshot.bookings[0]).not.toHaveProperty("image");
  });

  it("treats a blank user name as no user", () => {
    const snapshot = buildOfflineSnapshot([], { name: "   " });
    expect(snapshot.user).toBeNull();
    expect(snapshot.bookings).toEqual([]);
  });

  it("round-trips a snapshot through storage", () => {
    const storage = memoryStorage();
    const snapshot = validSnapshot();

    expect(writeOfflineSnapshot(snapshot, storage)).toBe(true);
    expect(readOfflineSnapshot(storage)).toEqual(snapshot);
  });

  it("reads absent or malformed state as null without throwing", () => {
    expect(readOfflineSnapshot(memoryStorage())).toBeNull();
    expect(readOfflineSnapshot(memoryStorage({ [OFFLINE_SNAPSHOT_KEY]: "{not json" }))).toBeNull();
    expect(
      readOfflineSnapshot(memoryStorage({ [OFFLINE_SNAPSHOT_KEY]: JSON.stringify({ version: 2 }) })),
    ).toBeNull();
  });

  it("classifies empty, invalid and valid stored values", () => {
    expect(parseOfflineSnapshot(null)).toEqual({ status: "empty" });
    expect(parseOfflineSnapshot("")).toEqual({ status: "empty" });
    expect(parseOfflineSnapshot("[]")).toEqual({ status: "invalid" });
    expect(parseOfflineSnapshot(JSON.stringify(validSnapshot()))).toMatchObject({ status: "ok" });
  });

  it.each([
    ["wrong version", { ...validSnapshot(), version: 2 }],
    ["missing savedAt", { ...validSnapshot(), savedAt: "not-a-date" }],
    ["missing user", { ...validSnapshot(), user: undefined }],
    ["bad user", { ...validSnapshot(), user: { name: 5 } }],
    ["non-array bookings", { ...validSnapshot(), bookings: {} }],
    [
      "unknown booking kind",
      { ...validSnapshot(), bookings: [{ ...validSnapshot().bookings[0], kind: "refund" }] },
    ],
    [
      "unknown booking status",
      { ...validSnapshot(), bookings: [{ ...validSnapshot().bookings[0], status: "lost" }] },
    ],
    [
      "off-site href",
      { ...validSnapshot(), bookings: [{ ...validSnapshot().bookings[0], href: "//evil.test" }] },
    ],
    [
      "empty title",
      { ...validSnapshot(), bookings: [{ ...validSnapshot().bookings[0], title: " " }] },
    ],
  ])("rejects a snapshot with %s", (_label, candidate) => {
    expect(parseOfflineSnapshot(JSON.stringify(candidate))).toEqual({ status: "invalid" });
  });

  it("refuses to write an invalid snapshot and keeps the stored record", () => {
    const storage = memoryStorage({ [OFFLINE_SNAPSHOT_KEY]: "legacy" });
    expect(writeOfflineSnapshot({ version: 1, savedAt: "2026-12-27T12:00:00Z" }, storage)).toBe(
      false,
    );
    expect(storage.entries.get(OFFLINE_SNAPSHOT_KEY)).toBe("legacy");
  });

  it("never replaces a corrupt record with an empty snapshot", () => {
    const corrupt = "{broken";
    const storage = memoryStorage({ [OFFLINE_SNAPSHOT_KEY]: corrupt });
    const empty = buildOfflineSnapshot([], null);

    expect(writeOfflineSnapshot(empty, storage)).toBe(false);
    expect(storage.entries.get(OFFLINE_SNAPSHOT_KEY)).toBe(corrupt);
  });

  it("quarantines a corrupt record before writing a fresh non-empty snapshot", () => {
    const corrupt = '{"version":1,"savedAt":"nonsense"}';
    const storage = memoryStorage({ [OFFLINE_SNAPSHOT_KEY]: corrupt });
    const snapshot = validSnapshot();

    expect(writeOfflineSnapshot(snapshot, storage)).toBe(true);
    expect(storage.entries.get(OFFLINE_SNAPSHOT_QUARANTINE_KEY)).toBe(corrupt);
    expect(readOfflineSnapshot(storage)).toEqual(snapshot);
  });

  it("keeps the first quarantined record instead of overwriting it", () => {
    const first = "{first";
    const storage = memoryStorage({
      [OFFLINE_SNAPSHOT_KEY]: "{second",
      [OFFLINE_SNAPSHOT_QUARANTINE_KEY]: first,
    });
    expect(writeOfflineSnapshot(validSnapshot(), storage)).toBe(true);
    expect(storage.entries.get(OFFLINE_SNAPSHOT_QUARANTINE_KEY)).toBe(first);
  });

  it("clears both the snapshot and the quarantined copy", () => {
    const storage = memoryStorage({
      [OFFLINE_SNAPSHOT_KEY]: JSON.stringify(validSnapshot()),
      [OFFLINE_SNAPSHOT_QUARANTINE_KEY]: "{old",
    });
    clearOfflineSnapshot(storage);
    expect(storage.entries.size).toBe(0);
  });

  it("survives unavailable or throwing storage", () => {
    const throwing: SnapshotStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("full");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readOfflineSnapshot(throwing)).toBeNull();
    expect(writeOfflineSnapshot(validSnapshot(), throwing)).toBe(false);
    expect(() => clearOfflineSnapshot(throwing)).not.toThrow();
    expect(readOfflineSnapshot(null)).toBeNull();
    expect(writeOfflineSnapshot(validSnapshot(), null)).toBe(false);
  });
});
