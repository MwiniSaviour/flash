import { describe, expect, it } from "vitest";

import {
  KITCHEN_DELIVERY_AVAILABLE,
  KITCHEN_DELIVERY_FALLBACK,
  KITCHEN_DELIVERY_NOTE,
  KITCHEN_ETA_FALLBACK,
  KITCHEN_TRUST_LABEL,
  KITCHEN_TRUST_NOTE,
  NEW_KITCHEN_ETA_MINUTES,
  hasKitchenRating,
  kitchenCity,
  kitchenDeliveryDetail,
  kitchenDeliveryNote,
  kitchenDeliveryQuote,
  kitchenDeliverySummary,
  kitchenDeliveryValue,
  kitchenDistanceAway,
  kitchenDistanceLabel,
  kitchenEtaDeliveryLabel,
  kitchenEtaLabel,
  kitchenNeighbourhood,
  kitchenPlace,
} from "./kitchen-display";

const newKitchen = {
  rating: 0,
  ratingCount: 0,
  etaMinutes: NEW_KITCHEN_ETA_MINUTES,
  deliveryFee: 0,
  distanceKm: 0,
  neighbourhood: "",
  city: "Wa",
};

const ratedKitchen = {
  rating: 4.8,
  ratingCount: 1240,
  etaMinutes: 25,
  deliveryFee: 15,
  distanceKm: 0.9,
  neighbourhood: "Osu",
  city: "Accra",
};

describe("new kitchen trust and location fallbacks", () => {
  it("treats a kitchen without reviews as unrated", () => {
    expect(hasKitchenRating(newKitchen)).toBe(false);
    expect(hasKitchenRating({ rating: 4.6, ratingCount: 0 })).toBe(false);
    expect(hasKitchenRating(ratedKitchen)).toBe(true);
  });

  it("describes an unset neighbourhood as anywhere in the city", () => {
    expect(kitchenNeighbourhood(newKitchen)).toBe("Anywhere in Wa");
    expect(kitchenPlace(newKitchen)).toBe("Anywhere in Wa");
    expect(kitchenNeighbourhood({ ...newKitchen, city: "  " })).toBe("Anywhere in Wa");
    expect(kitchenCity({ ...newKitchen, city: "  Tamale " })).toBe("Tamale");
  });

  it("keeps a real neighbourhood and avoids repeating the city", () => {
    expect(kitchenNeighbourhood(ratedKitchen)).toBe("Osu");
    expect(kitchenPlace(ratedKitchen)).toBe("Osu, Accra");
    expect(kitchenPlace({ ...ratedKitchen, neighbourhood: "Wa", city: "Wa" })).toBe("Wa");
    expect(kitchenPlace({ ...ratedKitchen, neighbourhood: "Osu", city: "" })).toBe("Osu");
  });

  it("hides an unset distance", () => {
    expect(kitchenDistanceAway(newKitchen)).toBeNull();
    expect(kitchenDistanceLabel(newKitchen)).toBeNull();
    expect(kitchenDistanceAway(ratedKitchen)).toBe("0.9 km away");
    expect(kitchenDistanceLabel(ratedKitchen)).toBe("0.9 km");
  });
});

describe("eta fallbacks", () => {
  it("uses faster delivery for an unset eta or a brand new kitchen's default", () => {
    expect(kitchenEtaLabel(newKitchen)).toBe(KITCHEN_ETA_FALLBACK);
    expect(kitchenEtaLabel({ ...newKitchen, etaMinutes: 0 })).toBe(KITCHEN_ETA_FALLBACK);
    expect(kitchenEtaLabel({ ...newKitchen, etaMinutes: -5 })).toBe(KITCHEN_ETA_FALLBACK);
    expect(kitchenEtaDeliveryLabel(newKitchen)).toBe(KITCHEN_ETA_FALLBACK);
  });

  it("keeps real times, including a new kitchen that set its own time", () => {
    expect(kitchenEtaLabel(ratedKitchen)).toBe("25 min");
    expect(kitchenEtaLabel({ ...newKitchen, etaMinutes: 45 })).toBe("45 min");
    expect(kitchenEtaLabel({ ...ratedKitchen, ratingCount: 0, etaMinutes: 30 })).toBe(
      KITCHEN_ETA_FALLBACK,
    );
    expect(kitchenEtaDeliveryLabel(ratedKitchen)).toBe("25 min delivery");
  });
});

describe("delivery fallbacks", () => {
  it("does not pretend an unconfigured delivery fee is free or zero", () => {
    expect(kitchenDeliveryQuote(newKitchen)).toBe(0);
    expect(kitchenDeliveryValue(newKitchen)).toBe(KITCHEN_DELIVERY_AVAILABLE);
    expect(kitchenDeliverySummary(newKitchen)).toBe(KITCHEN_DELIVERY_FALLBACK);
    expect(kitchenDeliveryDetail(newKitchen)).toBe(KITCHEN_DELIVERY_FALLBACK);
    expect(kitchenDeliveryNote(newKitchen)).toBe(KITCHEN_DELIVERY_NOTE);
  });

  it("quotes a configured kitchen and says when delivery is free", () => {
    expect(kitchenDeliveryQuote(ratedKitchen)).toBe(15);
    expect(kitchenDeliveryValue(ratedKitchen)).toBe("GHC15");
    expect(kitchenDeliverySummary(ratedKitchen)).toBe("GHC15 delivery");
    expect(kitchenDeliveryDetail(ratedKitchen)).toBe("Delivery GHC15");
    expect(kitchenDeliveryNote(ratedKitchen)).toBeNull();

    const free = { deliveryFee: 0, distanceKm: 2 };
    expect(kitchenDeliveryValue(free)).toBe("Free");
    expect(kitchenDeliverySummary(free)).toBe("Free delivery");
    expect(kitchenDeliveryDetail(free)).toBe("Free delivery");
    expect(kitchenDeliveryNote(free)).toBeNull();

    const distancePriced = { deliveryFee: 0, distanceKm: 6 };
    expect(kitchenDeliveryQuote(distancePriced)).toBe(6);
    expect(kitchenDeliveryValue(distancePriced)).toBe("GHC6");
    expect(kitchenDeliverySummary(distancePriced)).toBe("GHC6 delivery");
    expect(kitchenDeliveryDetail(distancePriced)).toBe("Delivery GHC6");
    expect(kitchenDeliveryNote(distancePriced)).toBeNull();
  });
});

describe("trust copy", () => {
  it("reads as an invitation, not a rating claim", () => {
    expect(KITCHEN_TRUST_LABEL).toBe("Trusted");
    expect(KITCHEN_TRUST_NOTE).toBe("New on ScalDive");
  });
});
