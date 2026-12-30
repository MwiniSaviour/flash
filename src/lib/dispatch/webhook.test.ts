import { createHmac } from "node:crypto";

import { describe, expect, it } from "vitest";

import {
  DISPATCH_WEBHOOK_TOLERANCE_SECONDS,
  dispatchWebhookSignature,
  parseDispatchWebhookEvent,
  verifyDispatchWebhookSignature,
} from "./webhook";

const SECRET = "whsec_test";
const BODY = JSON.stringify({
  eventId: "evt-1",
  appId: "flash",
  jobId: "job-1",
  taskId: "task-1",
  status: "en-route",
  occurredAt: "2026-12-30T12:00:00.000Z",
});

function sign(timestamp: string, raw = BODY, secret = SECRET): string {
  return createHmac("sha256", secret).update(`${timestamp}.${raw}`).digest("hex");
}

describe("dispatch webhook signatures", () => {
  it("signs timestamp and raw body with HMAC-SHA256 hex", () => {
    expect(dispatchWebhookSignature(SECRET, "1700000000", BODY)).toBe(sign("1700000000"));
  });

  it("accepts a matching signature inside the tolerance", () => {
    const nowSec = 1_700_000_000;
    expect(
      verifyDispatchWebhookSignature({
        secret: SECRET,
        rawBody: BODY,
        timestamp: String(nowSec),
        signature: sign(String(nowSec)),
        nowSec,
      }),
    ).toBe(true);
  });

  it("accepts the exact 300 second boundary and rejects one second past it", () => {
    const nowSec = 1_700_000_000;
    const edge = String(nowSec - DISPATCH_WEBHOOK_TOLERANCE_SECONDS);
    expect(
      verifyDispatchWebhookSignature({
        secret: SECRET,
        rawBody: BODY,
        timestamp: edge,
        signature: sign(edge),
        nowSec,
      }),
    ).toBe(true);

    const stale = String(nowSec - DISPATCH_WEBHOOK_TOLERANCE_SECONDS - 1);
    expect(
      verifyDispatchWebhookSignature({
        secret: SECRET,
        rawBody: BODY,
        timestamp: stale,
        signature: sign(stale),
        nowSec,
      }),
    ).toBe(false);
  });

  it("rejects wrong secrets, tampered bodies, missing headers and malformed hex", () => {
    const nowSec = 1_700_000_000;
    const timestamp = String(nowSec);
    const signature = sign(timestamp);
    const base = { secret: SECRET, rawBody: BODY, timestamp, signature, nowSec };

    expect(verifyDispatchWebhookSignature({ ...base, secret: "other" })).toBe(false);
    expect(verifyDispatchWebhookSignature({ ...base, rawBody: `${BODY} ` })).toBe(false);
    expect(verifyDispatchWebhookSignature({ ...base, timestamp: null })).toBe(false);
    expect(verifyDispatchWebhookSignature({ ...base, signature: "" })).toBe(false);
    expect(verifyDispatchWebhookSignature({ ...base, signature: "zz" })).toBe(false);
    expect(verifyDispatchWebhookSignature({ ...base, signature: signature.slice(0, 62) })).toBe(
      false,
    );
    expect(verifyDispatchWebhookSignature({ ...base, timestamp: "not-a-number" })).toBe(false);
  });
});

describe("dispatch webhook payload", () => {
  it("parses the engine event and trims optional fields", () => {
    expect(parseDispatchWebhookEvent(JSON.parse(BODY))).toEqual({
      eventId: "evt-1",
      appId: "flash",
      jobId: "job-1",
      taskId: "task-1",
      status: "en-route",
      occurredAt: "2026-12-30T12:00:00.000Z",
    });
    expect(parseDispatchWebhookEvent({ ...JSON.parse(BODY), taskId: "  " })).toEqual({
      eventId: "evt-1",
      appId: "flash",
      jobId: "job-1",
      taskId: null,
      status: "en-route",
      occurredAt: "2026-12-30T12:00:00.000Z",
    });
  });

  it("rejects missing or mistyped required fields", () => {
    expect(parseDispatchWebhookEvent(null)).toBeNull();
    expect(parseDispatchWebhookEvent("evt-1")).toBeNull();
    expect(parseDispatchWebhookEvent({ appId: "flash", jobId: "job-1", status: "delivered" })).toBeNull();
    expect(parseDispatchWebhookEvent({ eventId: "", appId: "flash", jobId: "j", status: "delivered" })).toBeNull();
    expect(parseDispatchWebhookEvent({ eventId: "e", appId: "flash", jobId: 7, status: "delivered" })).toBeNull();
    expect(parseDispatchWebhookEvent({ eventId: "e", appId: "flash", jobId: "j", status: "" })).toBeNull();
  });
});
