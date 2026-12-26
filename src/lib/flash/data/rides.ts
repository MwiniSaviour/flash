/**
 * Demo ride fixtures.
 *
 * The four classes are the vehicles Ghana actually moves on — the keke for
 * short trips around town, a taxi between towns, a minibus for groups and a
 * coach bus for long-distance travel — priced in whole cedis like every other
 * surface in ScalDive. Fixture ids are stable so existing rides keep their
 * class when the names change.
 */

import type { Driver, RideClass, RideClassId, RideQuote } from "@/lib/flash/types";

export const rideClasses: RideClass[] = [
  {
    id: "flash-bike",
    name: "Keke",
    description: "The three-wheeler for short trips around town",
    seats: 6,
    etaMinutes: 6,
    price: 8,
    perk: "Neighbourhood",
  },
  {
    id: "flash-go",
    name: "Taxi",
    description: "Hired car for trips between towns",
    seats: 4,
    etaMinutes: 12,
    price: 28,
    perk: "Intercity",
  },
  {
    id: "flash-xl",
    name: "Minibus",
    description: "Minibus for groups and longer trips",
    seats: 30,
    etaMinutes: 16,
    price: 35,
    perk: "Groups & intercity",
  },
  {
    id: "flash-comfort",
    name: "Bus",
    description: "Coach bus for long-distance travel",
    seats: 60,
    etaMinutes: 20,
    price: 45,
    perk: "Long-distance",
  },
];

/** The ride the booking sheet opens on. */
export const DEFAULT_RIDE_CLASS_ID: RideClassId = "flash-bike";

/** The biggest party ScalDive can carry in one ride — the Bus seats 60. */
export const MAX_PASSENGERS = 60;

export function defaultRideClass(classes: readonly RideClass[]): RideClass | undefined {
  return classes.find((item) => item.id === DEFAULT_RIDE_CLASS_ID) ?? classes[0];
}

export function cheapestRideForParty(
  classes: readonly RideClass[],
  passengers: number,
  fareFor: (rideClass: RideClass) => number,
): RideClass | undefined {
  return classes
    .filter((item) => item.seats >= passengers)
    .reduce<RideClass | undefined>(
      (cheapest, item) =>
        cheapest === undefined || fareFor(item) < fareFor(cheapest) ? item : cheapest,
      undefined,
    );
}

/**
 * The quote the Ride screen opens with. There is no default journey: the
 * distance is only a fallback estimate until the rider adds both points.
 */
export const rideQuote: RideQuote = {
  pickup: "",
  dropoff: "",
  distanceKm: 3.8,
  durationMinutes: 14,
  classes: rideClasses,
};

/** Saved places, offered under the pickup and drop-off fields. */
export const savedPlaces = [
  { id: "sp-home", label: "Home", detail: "Nii Boa Street, Ridge" },
  { id: "sp-work", label: "Work", detail: "Airport Residential" },
  { id: "sp-labadi", label: "Labadi Beach", detail: "Labadi" },
  { id: "sp-mad", label: "MAD", detail: "Accra Mall" },
];

export const drivers: Driver[] = [
  {
    id: "drv-kojo",
    name: "Kojo Mensah",
    rating: 4.92,
    photo: {
      src: "/assets/images/avatar-david-kuunyoo.jpg",
      alt: "Portrait of Kojo Mensah, the rider assigned to your booking",
    },
    plate: "GR-4821-X",
    vehicle: "Toyota Corolla • Silver",
    completedRides: 3184,
  },
  {
    id: "drv-ama",
    name: "Ama Boateng",
    rating: 4.88,
    photo: {
      src: "/assets/images/avatar-fatima-ba-nyagse.jpg",
      alt: "Portrait of Ama Boateng, the rider assigned to your booking",
    },
    plate: "GR-1094-B",
    vehicle: "Nissan Note • Blue",
    completedRides: 2210,
  },
  {
    id: "drv-yaw",
    name: "Yaw Osei",
    rating: 4.79,
    photo: {
      src: "/assets/images/avatar-solomon-geyidonyah.jpg",
      alt: "Portrait of Yaw Osei, the rider assigned to your booking",
    },
    plate: "GN-7732-K",
    vehicle: "Bajaj Keke • Yellow",
    completedRides: 1408,
  },
];
