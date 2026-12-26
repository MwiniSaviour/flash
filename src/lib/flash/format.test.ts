import { afterEach, describe, expect, it, vi } from "vitest";

import { eventDateRange, relativeDay, todayIso } from "./format";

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

describe("eventDateRange", () => {
  it("shows one day for a single-day or legacy event", () => {
    const single = eventDateRange("2026-11-20", "2026-11-20");
    expect(single).toBe(eventDateRange("2026-11-20"));
    expect(single).toContain("20 Nov");
    expect(single).not.toContain("–");
  });

  it("shows both ends of a multi-day event", () => {
    expect(eventDateRange("2026-11-20", "2026-11-22")).toMatch(
      /^Fri 20 Nov – Sun 22 Nov$/,
    );
  });
});
