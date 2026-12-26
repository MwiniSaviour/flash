import { describe, expect, it } from "vitest";

import { frequentRideDestinations } from "./ride-destinations";

describe("frequentRideDestinations", () => {
  it("suggests a place only after more than three booked rides there", () => {
    const three = Array.from({ length: 3 }, () => ({
      dropoff: "Labadi Beach, Accra",
      status: "completed",
    }));
    const four = [...three, { dropoff: "Labadi Beach, Accra", status: "completed" }];

    expect(frequentRideDestinations(three)).toEqual([]);
    expect(frequentRideDestinations(four)).toEqual([
      { id: "ride-suggestion-1", label: "Labadi Beach", detail: "Labadi Beach, Accra" },
    ]);
  });

  it("groups whitespace and case variants as the same destination", () => {
    const rides = [
      { dropoff: "Labadi Beach, Accra", status: "completed" },
      { dropoff: "  labadi beach,  accra ", status: "completed" },
      { dropoff: "LABADI BEACH, ACCRA", status: "requested" },
      { dropoff: "Labadi Beach, Accra", status: "scheduled" },
    ];

    expect(frequentRideDestinations(rides)).toHaveLength(1);
  });

  it("does not count cancelled rides or blank drop-offs", () => {
    const rides = [
      ...Array.from({ length: 4 }, () => ({ dropoff: "East Legon", status: "cancelled" })),
      ...Array.from({ length: 4 }, () => ({ dropoff: "   ", status: "completed" })),
    ];

    expect(frequentRideDestinations(rides)).toEqual([]);
  });

  it("orders the most-booked destinations first", () => {
    const rides = [
      ...Array.from({ length: 4 }, () => ({ dropoff: "East Legon", status: "completed" })),
      ...Array.from({ length: 6 }, () => ({ dropoff: "Labadi Beach, Accra", status: "completed" })),
    ];

    expect(frequentRideDestinations(rides).map((place) => place.detail)).toEqual([
      "Labadi Beach, Accra",
      "East Legon",
    ]);
  });
});
