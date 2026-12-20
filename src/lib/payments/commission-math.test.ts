import { describe, expect, it } from "vitest";

import { computeCommission, DEMO_SETTINGS } from "./commission-math";

describe("computeCommission", () => {
  it("pays the driver the delivery fee net of the delivery commission", () => {
    const result = computeCommission({
      itemsPesewas: 10_000, // GHS 100
      deliveryFeePesewas: 2_000, // GHS 20
      selfDelivery: false,
      settings: DEMO_SETTINGS,
    });

    expect(result.goodsPesewas).toBe(300);
    expect(result.deliveryPesewas).toBe(100);
    expect(result.totalPesewas).toBe(400);
    expect(result.sellerNetPesewas).toBe(9_700);
    expect(result.driverPesewas).toBe(1_900);
    expect(result.totalChargedPesewas).toBe(12_000);
    expect(
      result.sellerNetPesewas + result.driverPesewas + result.totalPesewas,
    ).toBe(result.totalChargedPesewas);
  });

  it("gives the driver nothing when the seller self-delivers", () => {
    const result = computeCommission({
      itemsPesewas: 10_000,
      deliveryFeePesewas: 0,
      selfDelivery: true,
      settings: DEMO_SETTINGS,
    });

    expect(result.driverPesewas).toBe(0);
    expect(result.deliveryPesewas).toBe(0);
    expect(result.sellerNetPesewas).toBe(9_500); // 500 bps self-delivery goods cut
    expect(result.totalPesewas).toBe(500);
  });

  it("passes a self-delivered delivery charge to the seller without a driver payout", () => {
    const result = computeCommission({
      itemsPesewas: 10_000,
      deliveryFeePesewas: 500,
      selfDelivery: true,
      settings: DEMO_SETTINGS,
    });

    expect(result.deliveryPesewas).toBe(0);
    expect(result.driverPesewas).toBe(0);
    expect(result.sellerNetPesewas).toBe(10_000);
    expect(result.totalPesewas).toBe(500);
    expect(result.totalChargedPesewas).toBe(10_500);
    expect(
      result.sellerNetPesewas + result.driverPesewas + result.totalPesewas,
    ).toBe(result.totalChargedPesewas);
  });
});
