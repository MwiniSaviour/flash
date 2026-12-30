import { createHmac, timingSafeEqual } from "node:crypto";

/** Oldest accepted signature clock skew for the shared dispatch webhook. */
export const DISPATCH_WEBHOOK_TOLERANCE_SECONDS = 300;

export type DispatchWebhookEvent = {
  eventId: string;
  appId: string;
  jobId: string;
  taskId: string | null;
  status: string;
  occurredAt: string | null;
};

/**
 * Hex HMAC-SHA256 of `${timestamp}.${rawBody}`, the exact scheme the shared
 * engine signs with in `dispatchWebhook.ts`.
 */
export function dispatchWebhookSignature(
  secret: string,
  timestamp: string,
  rawBody: string | Uint8Array,
): string {
  const mac = createHmac("sha256", secret).update(Buffer.from(`${timestamp}.`, "utf8"));
  return mac
    .update(typeof rawBody === "string" ? Buffer.from(rawBody, "utf8") : rawBody)
    .digest("hex");
}

export function verifyDispatchWebhookSignature(input: {
  secret: string;
  rawBody: string | Uint8Array;
  timestamp: string | null | undefined;
  signature: string | null | undefined;
  nowSec?: number;
}): boolean {
  const { secret, rawBody, timestamp, signature } = input;
  if (!secret || !timestamp || !signature) return false;

  const seconds = Number(timestamp);
  if (!Number.isFinite(seconds)) return false;
  const now = input.nowSec ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - seconds) > DISPATCH_WEBHOOK_TOLERANCE_SECONDS) return false;

  const providedHex = signature.trim();
  if (!/^[0-9a-fA-F]{64}$/.test(providedHex)) return false;

  const expected = createHmac("sha256", secret).update(Buffer.from(`${timestamp}.`, "utf8"));
  expected.update(typeof rawBody === "string" ? Buffer.from(rawBody, "utf8") : rawBody);
  const expectedBytes = expected.digest();
  const providedBytes = Buffer.from(providedHex, "hex");
  if (providedBytes.length !== expectedBytes.length) return false;
  return timingSafeEqual(providedBytes, expectedBytes);
}

/** Validates the wire payload; null when a required field is missing or wrong typed. */
export function parseDispatchWebhookEvent(value: unknown): DispatchWebhookEvent | null {
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  const eventId = typeof record.eventId === "string" ? record.eventId.trim() : "";
  const appId = typeof record.appId === "string" ? record.appId.trim() : "";
  const jobId = typeof record.jobId === "string" ? record.jobId.trim() : "";
  const status = typeof record.status === "string" ? record.status.trim() : "";
  if (!eventId || !appId || !jobId || !status) return null;

  return {
    eventId: eventId.slice(0, 200),
    appId: appId.slice(0, 80),
    jobId: jobId.slice(0, 200),
    taskId:
      typeof record.taskId === "string" && record.taskId.trim()
        ? record.taskId.trim().slice(0, 200)
        : null,
    status: status.slice(0, 60),
    occurredAt: typeof record.occurredAt === "string" ? record.occurredAt : null,
  };
}
