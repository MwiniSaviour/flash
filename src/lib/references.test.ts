import { describe, expect, it } from "vitest";

import { newDatedReference } from "./references";

describe("newDatedReference", () => {
  it("uses the UTC date and an eight-character uppercase suffix", () => {
    const reference = newDatedReference(new Date("2026-12-31T23:59:59Z"));

    expect(reference).toMatch(/^SD-20261231-[0-9A-F]{8}$/);
  });

  it("keeps legacy references distinct from new ScalDive references", () => {
    expect(newDatedReference(new Date("2026-12-19T12:00:00Z"))).not.toMatch(/^FL[SPC]-/);
  });

  it("generates different suffixes", () => {
    const now = new Date("2026-12-19T12:00:00Z");
    expect(newDatedReference(now)).not.toBe(newDatedReference(now));
  });
});
