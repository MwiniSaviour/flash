import { describe, expect, it } from "vitest";

import { rideClassImage, rideClassImages } from "../ride-class-images";
import { rideFareCedis } from "../pricing";
import {
  DEFAULT_RIDE_CLASS_ID,
  MAX_PASSENGERS,
  cheapestRideForParty,
  defaultRideClass,
  rideClasses,
  rideQuote,
} from "./rides";

describe("ride classes", () => {
  it("offers Keke, Taxi, Minibus and Bus in that order with the agreed capacities", () => {
    expect(
      rideClasses.map(({ id, name, seats, perk, description }) => ({
        id,
        name,
        seats,
        perk,
        description,
      })),
    ).toEqual([
      {
        id: "flash-bike",
        name: "Keke",
        seats: 6,
        perk: "Neighbourhood",
        description: "The three-wheeler for short trips around town",
      },
      {
        id: "flash-go",
        name: "Taxi",
        seats: 4,
        perk: "Intercity",
        description: "Hired car for trips between towns",
      },
      {
        id: "flash-xl",
        name: "Minibus",
        seats: 30,
        perk: "Groups & intercity",
        description: "Minibus for groups and longer trips",
      },
      {
        id: "flash-comfort",
        name: "Bus",
        seats: 60,
        perk: "Long-distance",
        description: "Coach bus for long-distance travel",
      },
    ]);
  });

  it("keeps stable class ids and carries no ScalDive branding", () => {
    expect(rideClasses.map((item) => item.id)).toEqual([
      "flash-bike",
      "flash-go",
      "flash-xl",
      "flash-comfort",
    ]);

    for (const item of rideClasses) {
      expect(`${item.name} ${item.description} ${item.perk}`).not.toMatch(/scaldive/i);
    }
  });

  it("opens on Keke and allows parties up to the 60-seat Bus", () => {
    expect(DEFAULT_RIDE_CLASS_ID).toBe("flash-bike");
    expect(defaultRideClass(rideClasses)?.name).toBe("Keke");
    expect(rideQuote.classes[0]?.name).toBe("Keke");
    expect(MAX_PASSENGERS).toBe(60);
  });

  it("has no default journey to prefill the booking sheet", () => {
    expect(rideQuote.pickup).toBe("");
    expect(rideQuote.dropoff).toBe("");
  });

  it("chooses the cheapest class that fits a growing party", () => {
    const fare = (item: (typeof rideClasses)[number]) => rideFareCedis(item.id, 10);

    expect(cheapestRideForParty(rideClasses, 6, fare)?.name).toBe("Keke");
    expect(cheapestRideForParty(rideClasses, 7, fare)?.name).toBe("Minibus");
    expect(cheapestRideForParty(rideClasses, 31, fare)?.name).toBe("Bus");
  });
});

describe("ride class photos", () => {
  it("maps every class to its vehicle photo with descriptive alt text", () => {
    expect(rideClassImages).toMatchObject({
      "flash-bike": {
        src: "/assets/images/ride-keke.jpg",
        alt: expect.stringMatching(/yellow keke/i),
      },
      "flash-go": {
        src: "/assets/images/ride-taxi.jpg",
        alt: expect.stringMatching(/taxi/i),
      },
      "flash-xl": {
        src: "/assets/images/ride-minibus.jpg",
        alt: expect.stringMatching(/minibus/i),
      },
      "flash-comfort": {
        src: "/assets/images/ride-bus.jpg",
        alt: expect.stringMatching(/bus/i),
      },
    });
  });

  it("falls back to the taxi photo for an unknown class", () => {
    expect(rideClassImage("unknown")).toEqual(rideClassImages["flash-go"]);
  });
});
