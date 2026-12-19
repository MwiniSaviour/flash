import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  listBusinesses: vi.fn(),
  listTickets: vi.fn(),
  listBookings: vi.fn(),
  listUserPayments: vi.fn(),
  getSavedPlaces: vi.fn(),
  getNotifications: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("./repository", () => ({
  listBusinesses: mocks.listBusinesses,
  listTickets: mocks.listTickets,
  listBookings: mocks.listBookings,
  listUserPayments: mocks.listUserPayments,
  getSavedPlaces: mocks.getSavedPlaces,
}));
vi.mock("./notifications", () => ({
  getNotifications: mocks.getNotifications,
}));

import {
  getProfileNotifications,
  getProfileOverview,
  getProfilePayments,
  getProfileSavedPlaces,
} from "./profile-reads";

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("profile backend reads", () => {
  it("keeps the profile renderable when one backend slice fails", async () => {
    const business = { id: "biz-1", name: "Wa Kitchen" };
    const booking = { id: "bkg-1", kind: "ride" };
    const inbox = { items: [], unread: 2 };
    mocks.listBusinesses.mockResolvedValue([business]);
    mocks.listTickets.mockRejectedValue(new Error("connection refused"));
    mocks.listBookings.mockResolvedValue([booking]);
    mocks.getNotifications.mockResolvedValue(inbox);

    const overview = await getProfileOverview();

    expect(overview.businesses).toEqual([business]);
    expect(overview.tickets).toEqual([]);
    expect(overview.bookings).toEqual([booking]);
    expect(overview.inbox).toEqual(inbox);
    expect(console.error).toHaveBeenCalled();
  });

  it("returns an empty inbox instead of throwing when notifications fail", async () => {
    mocks.getNotifications.mockRejectedValue(new Error("connection refused"));

    await expect(getProfileNotifications()).resolves.toEqual({ items: [], unread: 0 });
  });

  it("returns empty payments instead of throwing when the payments read fails", async () => {
    mocks.listUserPayments.mockRejectedValue(new Error("connection refused"));

    await expect(getProfilePayments()).resolves.toEqual([]);
  });

  it("returns empty saved places instead of throwing when the places read fails", async () => {
    mocks.getSavedPlaces.mockRejectedValue(new Error("connection refused"));

    await expect(getProfileSavedPlaces()).resolves.toEqual([]);
  });
});
