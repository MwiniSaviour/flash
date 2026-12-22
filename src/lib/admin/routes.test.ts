import { describe, expect, it } from "vitest";

import { isAdminHostAllowedPath, isPromoAdminPath } from "./routes";

describe("promo admin route exemption", () => {
  it("allows the banners page and its descendants", () => {
    expect(isPromoAdminPath("/admin/banners")).toBe(true);
    expect(isPromoAdminPath("/admin/banners/bnr-1")).toBe(true);
  });

  it("does not allow other admin routes or lookalike prefixes", () => {
    expect(isPromoAdminPath("/admin")).toBe(false);
    expect(isPromoAdminPath("/admin/")).toBe(false);
    expect(isPromoAdminPath("/admin/orders")).toBe(false);
    expect(isPromoAdminPath("/admin/bannersx")).toBe(false);
    expect(isPromoAdminPath("/administrator")).toBe(false);
  });
});

describe("ADMIN_HOST local path allowlist", () => {
  it("allows sign-in, Clerk webhooks and the banners editor", () => {
    expect(isAdminHostAllowedPath("/sign-in")).toBe(true);
    expect(isAdminHostAllowedPath("/sign-in/factor-one")).toBe(true);
    expect(isAdminHostAllowedPath("/api/webhooks/clerk")).toBe(true);
    expect(isAdminHostAllowedPath("/admin/banners")).toBe(true);
    expect(isAdminHostAllowedPath("/admin/banners/bnr-1")).toBe(true);
  });

  it("rejects everything else, including the shared admin root", () => {
    expect(isAdminHostAllowedPath("/")).toBe(false);
    expect(isAdminHostAllowedPath("/events")).toBe(false);
    expect(isAdminHostAllowedPath("/admin")).toBe(false);
    expect(isAdminHostAllowedPath("/admin/orders")).toBe(false);
    expect(isAdminHostAllowedPath("/admin/bannersx")).toBe(false);
  });
});
