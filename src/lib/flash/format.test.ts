import { afterEach, describe, expect, it, vi } from "vitest";

import { relativeDay, todayIso } from "./format";

describe("relativeDay", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("defaults to the real local calendar day", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 26, 10, 30, 0));

    expect(todayIso()).toBe("2026-12-26");
    expect(relativeDay("2026-12-26")).toBe("Today");
    expect(relativeDay("2026-12-27")).toBe("Tomorrow");
    expect(relativeDay("2026-12-25")).toBe("Yesterday");
  });

  it("accepts an explicit day for fixture-based screens", () => {
    expect(relativeDay("2026-11-15", "2026-11-15")).toBe("Today");
    expect(relativeDay("2026-11-16", "2026-11-15")).toBe("Tomorrow");
    expect(relativeDay("2026-11-14", "2026-11-15")).toBe("Yesterday");
  });
});
