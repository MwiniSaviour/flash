import { createHmac, timingSafeEqual } from "node:crypto";

export const HUB_TOLERANCE_MS = 5 * 60 * 1000;

/**
 * Verifies the shared Scalmint hub's `x-hub-signature` header.
 *
 * The hub signs `<timestamp>.<raw body>` with HMAC-SHA256 and sends
 * `t=<ms>,v1=<hex>`. A timestamp outside the tolerance window is rejected so
 * a captured delivery cannot be replayed indefinitely.
 */
export function verifyHubSignature(
  secret: string | null | undefined,
  raw: ArrayBuffer | Buffer | string,
  header: string | null | undefined,
  toleranceMs = HUB_TOLERANCE_MS,
): boolean {
  if (!secret || !header) return false;

  let timestamp = Number.NaN;
  let signature = "";
  for (const part of header.split(",")) {
    const index = part.indexOf("=");
    if (index <= 0) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (key === "t") timestamp = Number(value);
    else if (key === "v1") signature = value;
  }

  if (!Number.isFinite(timestamp) || !signature) return false;
  if (Math.abs(Date.now() - timestamp) > toleranceMs) return false;

  const body =
    typeof raw === "string" ? raw : Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
  const expected = Buffer.from(
    createHmac("sha256", secret)
      .update(`${timestamp}.`)
      .update(body)
      .digest("hex"),
    "hex",
  );
  const received = Buffer.from(signature, "hex");
  return expected.length === received.length && timingSafeEqual(expected, received);
}
