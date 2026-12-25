import { describe, expect, it } from "vitest";

import { engineRideClass, type DispatchRideClass } from "./types";

describe("engineRideClass", () => {
  it.each<[string, DispatchRideClass]>([
    ["flash-bike", "economy"],
    ["flash-go", "comfort"],
    ["flash-xl", "suv"],
    ["flash-comfort", "suv"],
    ["unknown", "economy"],
  ])("maps %s to %s", (rideClass, expected) => {
    expect(engineRideClass(rideClass)).toBe(expected);
  });
});
