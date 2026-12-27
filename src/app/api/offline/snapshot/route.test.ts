import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Booking } from "@/lib/flash/types";

const state = vi.hoisted(() => ({
  userId: null as string | null,
  user: null as { name: string } | null,
  bookings: [] as Booking[],
  bookingsCalls: 0,
  failBookings: false,
  authError: false,
}));

vi.mock("@/lib/auth/server", () => ({
  currentUserId: async () => {
    if (state.authError) throw new Error("session unavailable");
    return state.userId;
  },
}));
vi.mock("@/lib/flash/public-reads", () => ({
  publicReads: {
    currentUser: async () => state.user,
  },
}));
vi.mock("@/lib/flash/repository", () => ({
  listBookings: async () => {
    state.bookingsCalls += 1;
    if (state.failBookings) throw new Error("Database is not configured");
    return state.bookings;
  },
}));

import { GET } from "./route";

const booking: Booking = {
  id: "evt-ticket-1",
  kind: "ticket",
  title: "Sunset Live",
  subtitle: "General × 2",
  status: "confirmed",
  when: "2026-12-31T20:00:00.000Z",
  price: 200,
  reference: "SD-ABC123",
  image: { src: "/assets/images/event.jpg", alt: "A concert crowd" },
  details: ["Independence Square, Accra"],
  href: "/tickets/evt-ticket-1",
};

describe("offline snapshot route", () => {
  beforeEach(() => {
    state.userId = null;
    state.user = null;
    state.bookings = [];
    state.bookingsCalls = 0;
    state.failBookings = false;
    state.authError = false;
  });

  it("rejects a signed-out visitor with 401 and no-store", async () => {
    const response = await GET();

    expect(response.status).toBe(401);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(state.bookingsCalls).toBe(0);
  });

  it("returns the signed-in customer's snapshot with only the display fields", async () => {
    state.userId = "user-1";
    state.user = { name: "Saviour Mwini" };
    state.bookings = [booking];

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(body).toMatchObject({
      version: 1,
      user: { name: "Saviour Mwini" },
      bookings: [
        {
          id: "evt-ticket-1",
          kind: "ticket",
          title: "Sunset Live",
          subtitle: "General × 2",
          status: "confirmed",
          when: "2026-12-31T20:00:00.000Z",
          reference: "SD-ABC123",
          href: "/tickets/evt-ticket-1",
        },
      ],
    });
    expect(Number.isNaN(Date.parse(body.savedAt))).toBe(false);
    expect(body.bookings[0]).not.toHaveProperty("image");
    expect(body.bookings[0]).not.toHaveProperty("details");
    expect(body.bookings[0]).not.toHaveProperty("price");
  });

  it("returns 503 instead of an empty snapshot when the ledger cannot be read", async () => {
    state.userId = "user-1";
    state.user = { name: "Saviour Mwini" };
    state.failBookings = true;

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(body).not.toHaveProperty("bookings");
  });

  it("returns 503 when the session cannot be read", async () => {
    state.authError = true;

    const response = await GET();
    expect(response.status).toBe(503);
  });

  it("still returns bookings with a null user when the profile row is missing", async () => {
    state.userId = "user-1";
    state.user = null;
    state.bookings = [booking];

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.user).toBeNull();
    expect(body.bookings).toHaveLength(1);
  });
});
