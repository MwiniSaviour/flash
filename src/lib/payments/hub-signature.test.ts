import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";

import { HUB_TOLERANCE_MS, verifyHubSignature } from "./hub-signature";

const raw = JSON.stringify({
  event: "charge.success",
  data: { reference: "FLP-TEST-1", status: "success" },
});
const secret = "hub_secret";

function signed(headerSecret = secret, timestamp = Date.now(), body = raw): string {
  const v1 = createHmac("sha256", headerSecret)
    .update(`${timestamp}.${body}`)
    .digest("hex");
  return `t=${timestamp},v1=${v1}`;
}

describe("verifyHubSignature", () => {
  it("accepts a fresh signature from the shared hub", () => {
    expect(verifyHubSignature(secret, raw, signed())).toBe(true);
  });

  it("rejects a body changed after signing", () => {
    const header = signed();
    expect(verifyHubSignature(secret, `${raw} `, header)).toBe(false);
  });

  it("rejects a signature outside the tolerance window", () => {
    const stale = signed(secret, Date.now() - HUB_TOLERANCE_MS - 1);
    expect(verifyHubSignature(secret, raw, stale)).toBe(false);
  });

  it("rejects missing or malformed headers", () => {
    expect(verifyHubSignature(secret, raw, null)).toBe(false);
    expect(verifyHubSignature(secret, raw, "v1=deadbeef")).toBe(false);
    expect(verifyHubSignature(secret, raw, "t=not-a-number,v1=deadbeef")).toBe(false);
    expect(verifyHubSignature(secret, raw, "t=1,v1=")).toBe(false);
  });

  it("rejects a signature made with a different secret", () => {
    expect(verifyHubSignature(secret, raw, signed("other_secret"))).toBe(false);
  });

  it("rejects when no subscriber secret is configured", () => {
    expect(verifyHubSignature(null, raw, signed())).toBe(false);
  });
});
