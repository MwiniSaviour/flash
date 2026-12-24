import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  getEnv: () => ({ siteUrl: "https://scaldive.test" }),
}));

import robots from "./robots";

describe("robots", () => {
  it("allows public search while keeping private routes out", () => {
    const result = robots();
    const rule = Array.isArray(result.rules) ? result.rules[0] : result.rules;
    const disallow = Array.isArray(rule.disallow) ? rule.disallow : [rule.disallow];

    expect(disallow).not.toContain("/search");
    expect(disallow).toContain("/tickets/");
    expect(disallow).toContain("/dashboard");
  });
});
