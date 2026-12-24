import { describe, expect, it } from "vitest";

import type { Business } from "./types";
import {
  consoleBackTarget,
  consoleBusinesses,
  consoleEntryHref,
  consoleHref,
  ownedConsoleKinds,
  productsEntryHref,
} from "./console";

function business(
  id: string,
  kind: Business["kind"],
  status: Business["status"] = "approved",
): Business {
  return {
    id,
    userId: "user-1",
    kind,
    name: id,
    email: "",
    phone: "",
    neighbourhood: "",
    city: "",
    about: "",
    status,
    createdAt: "2026-12-23T00:00:00.000Z",
    settlement: {
      configured: false,
      verified: false,
      type: null,
      bankCode: "",
      accountLast4: "",
    },
  };
}

const driver = business("driver-1", "driver");
const kitchen = business("kitchen-1", "restaurant");
const pendingKitchen = business("kitchen-2", "restaurant", "pending");
const declinedEvents = business("events-1", "events", "declined");
const events = business("events-2", "events");

describe("console entry policy", () => {
  it("sends zero console businesses, including a driver-only account, to apply", () => {
    expect(consoleEntryHref([])).toBe("/business/apply");
    expect(consoleEntryHref([driver])).toBe("/business/apply");
    expect(productsEntryHref([driver])).toBe("/business/apply");
  });

  it("opens a single console directly, including pending and declined businesses", () => {
    expect(consoleEntryHref([driver, pendingKitchen])).toBe(
      consoleHref("restaurant", "kitchen-2"),
    );
    expect(productsEntryHref([driver, declinedEvents])).toBe(
      consoleHref("events", "events-1"),
    );
  });

  it("uses the hub and products hub for two or more console businesses", () => {
    const all = [driver, pendingKitchen, declinedEvents, events];

    expect(consoleEntryHref(all)).toBe("/dashboard");
    expect(productsEntryHref(all)).toBe("/dashboard/products");
  });

  it("filters drivers and returns the owned product kinds once", () => {
    expect(consoleBusinesses([driver, kitchen, declinedEvents, events]).map((b) => b.id)).toEqual([
      "kitchen-1",
      "events-1",
      "events-2",
    ]);
    expect(ownedConsoleKinds([driver, events, kitchen, pendingKitchen])).toEqual([
      "restaurant",
      "events",
    ]);
    expect(ownedConsoleKinds([kitchen, pendingKitchen])).toEqual(["restaurant"]);
  });

  it("chooses the notifications back link from the console count", () => {
    expect(consoleBackTarget([driver, kitchen])).toEqual({
      href: consoleHref("restaurant", "kitchen-1"),
      label: "Back to your console",
    });
    expect(consoleBackTarget([kitchen, events])).toEqual({
      href: "/dashboard",
      label: "Back to business hub",
    });
  });
});
