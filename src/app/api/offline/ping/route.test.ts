import { describe, expect, it } from "vitest";

import { GET } from "./route";

describe("offline ping route", () => {
  it("answers 204 with no body and no caching", async () => {
    const response = await GET();

    expect(response.status).toBe(204);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(await response.text()).toBe("");
  });
});
