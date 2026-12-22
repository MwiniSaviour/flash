import { describe, expect, it } from "vitest";

import {
  isPromoBannerLive,
  toPromoBanner,
  validatePromoBannerInput,
} from "./promo-banners";
import type { PromoBannerRow } from "./rows";

const row: PromoBannerRow = {
  id: "bnr-test",
  category: "app",
  title: "ScalDive in your pocket",
  body: "Tickets, food, rides and parcels in one app.",
  cta_label: "Open ScalDive",
  cta_href: "/wa",
  image_src: "https://res.cloudinary.com/flash/image/upload/v1/flash/admin_1/promo/flyer.webp",
  image_alt: "A flyer showing the ScalDive app",
  image_public_id: "flash/admin_1/promo/flyer",
  active: true,
  position: 2,
  starts_at: "2026-12-01T00:00:00.000Z",
  ends_at: "2026-12-31T23:59:59.000Z",
  created_at: "2026-12-01T00:00:00.000Z",
  updated_at: "2026-12-02T00:00:00.000Z",
};

describe("toPromoBanner", () => {
  it("maps snake_case columns to the view model", () => {
    const banner = toPromoBanner(row);

    expect(banner).toMatchObject({
      id: "bnr-test",
      category: "app",
      title: "ScalDive in your pocket",
      body: "Tickets, food, rides and parcels in one app.",
      ctaLabel: "Open ScalDive",
      ctaHref: "/wa",
      imagePublicId: "flash/admin_1/promo/flyer",
      active: true,
      position: 2,
      startsAt: "2026-12-01T00:00:00.000Z",
      endsAt: "2026-12-31T23:59:59.000Z",
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-02T00:00:00.000Z",
    });
    expect(banner.image).toEqual({
      src: "https://res.cloudinary.com/flash/image/upload/v1/flash/admin_1/promo/flyer.webp",
      alt: "A flyer showing the ScalDive app",
    });
  });

  it("omits the image when the row has none", () => {
    const banner = toPromoBanner({ ...row, image_src: null, image_alt: null, image_public_id: null });

    expect(banner.image).toBeUndefined();
    expect(banner.imagePublicId).toBeUndefined();
  });
});

describe("isPromoBannerLive", () => {
  const now = new Date("2026-12-15T12:00:00.000Z");

  it("accepts an active banner within its date window", () => {
    expect(isPromoBannerLive(toPromoBanner(row), now)).toBe(true);
  });

  it("rejects inactive banners", () => {
    expect(isPromoBannerLive(toPromoBanner({ ...row, active: false }), now)).toBe(false);
  });

  it("rejects banners before their start or after their end", () => {
    expect(
      isPromoBannerLive(toPromoBanner({ ...row, starts_at: "2026-12-20T00:00:00.000Z" }), now),
    ).toBe(false);
    expect(
      isPromoBannerLive(toPromoBanner({ ...row, ends_at: "2026-12-10T00:00:00.000Z" }), now),
    ).toBe(false);
  });

  it("accepts banners with no date window", () => {
    expect(
      isPromoBannerLive(toPromoBanner({ ...row, starts_at: null, ends_at: null }), now),
    ).toBe(true);
  });
});

describe("validatePromoBannerInput", () => {
  const valid = {
    category: "update",
    title: "Wa first",
    body: "ScalDive is onboarding Wa venues, kitchens and drivers first.",
    ctaLabel: "See ScalDive in Wa",
    ctaHref: "/wa",
    imageSrc: null,
    imageAlt: null,
    imagePublicId: null,
    active: true,
    position: 1,
    startsAt: null,
    endsAt: null,
  };

  it("normalizes a valid text-led banner", () => {
    const result = validatePromoBannerInput(valid);

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toMatchObject({
        category: "update",
        title: "Wa first",
        active: true,
        position: 1,
        startsAt: null,
        endsAt: null,
      });
    }
  });

  it("rejects an unknown category", () => {
    const result = validatePromoBannerInput({ ...valid, category: "sponsored" });
    expect(result.ok).toBe(false);
  });

  it("rejects empty required copy", () => {
    for (const field of ["title", "body", "ctaLabel", "ctaHref"] as const) {
      expect(validatePromoBannerInput({ ...valid, [field]: "   " }).ok).toBe(false);
    }
  });

  it("accepts internal paths and https links but rejects unsafe CTA values", () => {
    expect(validatePromoBannerInput({ ...valid, ctaHref: "/events" }).ok).toBe(true);
    expect(validatePromoBannerInput({ ...valid, ctaHref: "https://scalmint.com/wa" }).ok).toBe(
      true,
    );

    for (const ctaHref of ["events", "//evil.example", "javascript:alert(1)", "http://example.com", "/\\evil"]) {
      expect(validatePromoBannerInput({ ...valid, ctaHref }).ok).toBe(false);
    }
  });

  it("requires alt text when an image is present", () => {
    const result = validatePromoBannerInput({
      ...valid,
      imageSrc: "https://res.cloudinary.com/flash/image/upload/v1/flash/admin_1/promo/flyer.webp",
      imageAlt: "  ",
    });
    expect(result.ok).toBe(false);
  });

  it("rejects an end date earlier than the start date", () => {
    const result = validatePromoBannerInput({
      ...valid,
      startsAt: "2026-12-20T10:00:00.000Z",
      endsAt: "2026-12-19T10:00:00.000Z",
    });
    expect(result.ok).toBe(false);
  });

  it("rejects a negative or fractional position", () => {
    expect(validatePromoBannerInput({ ...valid, position: -1 }).ok).toBe(false);
    expect(validatePromoBannerInput({ ...valid, position: 1.5 }).ok).toBe(false);
  });
});
