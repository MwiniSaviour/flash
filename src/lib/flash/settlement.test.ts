import { describe, expect, it } from "vitest";

import { settlementSummaryFromRow } from "./settlement";

const complete = {
  settlement_bank: "MTN",
  settlement_account: "4567",
  settlement_type: "mobile_money",
  transfer_recipient_code: "RCP_secret",
  settlement_verified: true,
};

describe("settlementSummaryFromRow", () => {
  it("hydrates a complete verified settlement without exposing private fields", () => {
    const summary = settlementSummaryFromRow(complete);

    expect(summary).toEqual({
      configured: true,
      verified: true,
      type: "mobile_money",
      bankCode: "MTN",
      accountLast4: "4567",
    });
    expect(JSON.stringify(summary)).not.toContain("RCP_secret");
    expect(Object.keys(summary).sort()).toEqual([
      "accountLast4",
      "bankCode",
      "configured",
      "type",
      "verified",
    ]);
  });

  it("treats an unverified row as unconfigured", () => {
    expect(settlementSummaryFromRow({ ...complete, settlement_verified: false })).toMatchObject({
      configured: false,
      verified: false,
    });
  });

  it("treats a verified row with no recipient as unconfigured", () => {
    expect(settlementSummaryFromRow({ ...complete, transfer_recipient_code: "" })).toMatchObject({
      configured: false,
      verified: false,
    });
  });

  it("treats a malformed stored account as unconfigured and never returns it", () => {
    const summary = settlementSummaryFromRow({
      ...complete,
      settlement_account: "0241234567",
    });

    expect(summary.configured).toBe(false);
    expect(summary.verified).toBe(false);
    expect(summary.accountLast4).toBe("");
    expect(JSON.stringify(summary)).not.toContain("0241234567");
  });

  it("ignores an unknown settlement type", () => {
    expect(settlementSummaryFromRow({ ...complete, settlement_type: "card" })).toMatchObject({
      configured: false,
      verified: false,
      type: null,
    });
  });

  it("handles legacy rows with missing settlement columns", () => {
    expect(settlementSummaryFromRow({})).toEqual({
      configured: false,
      verified: false,
      type: null,
      bankCode: "",
      accountLast4: "",
    });
  });
});
