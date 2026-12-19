import { randomBytes } from "node:crypto";

export function newDatedReference(now = new Date()): string {
  const date = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, "0")}${String(now.getUTCDate()).padStart(2, "0")}`;
  return `SD-${date}-${randomBytes(4).toString("hex").toUpperCase()}`;
}
