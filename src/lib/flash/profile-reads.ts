import "server-only";

import { getNotifications } from "./notifications";
import {
  getSavedPlaces,
  listBookings,
  listBusinesses,
  listTickets,
  listUserPayments,
} from "./repository";
import type { Booking, Business, SavedPlace, Ticket } from "./types";

export type ProfileInbox = { items: Awaited<ReturnType<typeof getNotifications>>["items"]; unread: number };
export type ProfilePayment = Awaited<ReturnType<typeof listUserPayments>>[number];

export type ProfileOverview = {
  businesses: Business[];
  tickets: Ticket[];
  bookings: Booking[];
  inbox: ProfileInbox;
};

/**
 * The profile screens share one backend loader, but a single flaky query must
 * not blank the whole account page. Each slice falls back independently and
 * logs the failure so one PostgREST timeout does not look like a lost account.
 */
async function settle<T>(label: string, read: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await read();
  } catch (error) {
    console.error(`[profile] ${label} read failed; serving fallback`, error);
    return fallback;
  }
}

export async function getProfileOverview(): Promise<ProfileOverview> {
  const [businesses, tickets, bookings, inbox] = await Promise.all([
    settle("businesses", listBusinesses, []),
    settle("tickets", listTickets, []),
    settle("bookings", listBookings, []),
    settle("notifications", getNotifications, { items: [], unread: 0 }),
  ]);
  return { businesses, tickets, bookings, inbox };
}

export async function getProfileNotifications(): Promise<ProfileInbox> {
  return settle("notifications", getNotifications, { items: [], unread: 0 });
}

export async function getProfilePayments(): Promise<ProfilePayment[]> {
  return settle("payments", listUserPayments, []);
}

export async function getProfileSavedPlaces(): Promise<SavedPlace[]> {
  return settle("saved places", getSavedPlaces, []);
}
