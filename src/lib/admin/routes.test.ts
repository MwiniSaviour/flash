import { describe, expect, it } from "vitest";

import {
  isAdminHostAllowedPath,
  isBusinessApprovalsPath,
  isLocalAdminPath,
  isPromoAdminPath,
} from "./routes";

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

describe("business approvals route exemption", () => {
  it("allows the local dashboard and approvals alias", () => {
    expect(isBusinessApprovalsPath("/admin")).toBe(true);
    expect(isBusinessApprovalsPath("/admin/")).toBe(true);
    expect(isBusinessApprovalsPath("/admin/approvals")).toBe(true);
    expect(isBusinessApprovalsPath("/admin/approvals/app-1")).toBe(true);
  });

  it("does not allow other admin routes or lookalike prefixes", () => {
    expect(isBusinessApprovalsPath("/admin/orders")).toBe(false);
    expect(isBusinessApprovalsPath("/admin/approvalsx")).toBe(false);
    expect(isBusinessApprovalsPath("/admin/banners")).toBe(false);
    expect(isBusinessApprovalsPath("/administrator")).toBe(false);
  });

  it("treats banners, approvals and the dashboard root as local", () => {
    expect(isLocalAdminPath("/admin")).toBe(true);
    expect(isLocalAdminPath("/admin/approvals")).toBe(true);
    expect(isLocalAdminPath("/admin/banners")).toBe(true);
    expect(isLocalAdminPath("/admin/orders")).toBe(false);
    expect(isLocalAdminPath("/administrator")).toBe(false);
  });
});

describe("ADMIN_HOST local path allowlist", () => {
  it("keeps the legacy host redirecting the local dashboard and approvals", () => {
    expect(isAdminHostAllowedPath("/admin")).toBe(false);
    expect(isAdminHostAllowedPath("/admin/approvals")).toBe(false);
  });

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
