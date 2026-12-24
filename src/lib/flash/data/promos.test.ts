import { describe, expect, it } from "vitest";

import { promoBanners } from "./promos";

describe("seeded promo banners", () => {
  it("does not claim a single-city launch or onboarding story that is not true", () => {
    const copy = promoBanners
      .map((banner) => `${banner.title} ${banner.body} ${banner.ctaLabel}`)
      .join(" ");

    expect(copy).not.toMatch(
      /One app for Wa|Wa first|Know a Wa business|onboarding Wa venues/i,
    );
    expect(copy).toContain("Ghana");
    expect(copy).toContain("city");
  });
});
