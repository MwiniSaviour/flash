/**
 * The two seller accounts that own the seeded catalogue.
 *
 * Rides are deliberately unowned: they are a fare model, not a seller listing.
 * Everything else in the catalogue belongs to one of these accounts and one of
 * its approved businesses, so no event or kitchen is an orphan row.
 */

import { UNCONFIGURED_SETTLEMENT } from "@/lib/flash/settlement";
import type { Business, FlashUser } from "@/lib/flash/types";

export const PRIMARY_SELLER_ID = "usr-saviour-mwini";

export const SECOND_SELLER_ID = "usr-seller-nana-adjei";

export const secondSeller: FlashUser = {
  id: SECOND_SELLER_ID,
  name: "Nana Adjei",
  email: "nana.adjei@scaldive.gh",
  avatarUrl: "/assets/images/avatar-grace-adengaa.jpg",
  memberSince: "March 2025",
  notificationsEnabled: true,
};

export const secondSellerBusinesses: Business[] = [
  {
    id: "biz-nana-kitchen",
    userId: SECOND_SELLER_ID,
    kind: "restaurant",
    name: "Nana's Kitchen",
    email: "orders@nanaskitchen.example.gh",
    phone: "+233 20 555 0188",
    neighbourhood: "East Legon",
    city: "Accra",
    about: "A small East Legon kitchen cooking for the neighbourhood.",
    status: "approved",
    createdAt: "2026-09-02T09:00:00.000Z",
    decidedAt: "2026-09-04T10:12:00.000Z",
    settlement: UNCONFIGURED_SETTLEMENT,
  },
  {
    id: "biz-nana-live",
    userId: SECOND_SELLER_ID,
    kind: "events",
    name: "Nana Live",
    email: "crew@nanalive.example.gh",
    phone: "+233 27 444 0190",
    neighbourhood: "Airport Residential",
    city: "Accra",
    about: "Independent music and food nights around the city.",
    status: "approved",
    createdAt: "2026-08-19T14:30:00.000Z",
    decidedAt: "2026-08-21T08:05:00.000Z",
    settlement: UNCONFIGURED_SETTLEMENT,
  },
];

/** Deterministic ownership, split between the two approved sellers. */
export function ownershipFor(index: number, kind: "restaurant" | "events") {
  if (index % 2 === 0) {
    return {
      ownerId: PRIMARY_SELLER_ID,
      businessId: kind === "restaurant" ? "biz-auntie-muni" : "biz-urban-vibes",
    };
  }
  return {
    ownerId: SECOND_SELLER_ID,
    businessId: kind === "restaurant" ? "biz-nana-kitchen" : "biz-nana-live",
  };
}
