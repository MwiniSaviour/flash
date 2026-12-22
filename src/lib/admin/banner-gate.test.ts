import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  env: { clerkPublishableKey: "pk_test" as string | null },
  auth: vi.fn(),
  requireAdmin: vi.fn(),
  createAdminClient: vi.fn(),
  listAllPromoBanners: vi.fn(),
  signInHref: vi.fn((path: string) => `/sign-in?redirect_url=${encodeURIComponent(path)}`),
  error: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ auth: mocks.auth }));
vi.mock("@/lib/env", () => ({ getEnv: () => mocks.env }));
vi.mock("@/lib/admin/auth", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/admin/promo-repository", () => ({
  listAllPromoBanners: mocks.listAllPromoBanners,
}));
vi.mock("@/lib/auth/return-to", () => ({ signInHref: mocks.signInHref }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: mocks.createAdminClient,
}));

import { openBannerAdmin } from "./banner-gate";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.env.clerkPublishableKey = "pk_test";
  mocks.auth.mockResolvedValue({ userId: "user-1" });
  mocks.requireAdmin.mockResolvedValue({ id: "admin-1", name: "Admin", email: "a@example.com", role: "admin" });
  mocks.createAdminClient.mockReturnValue({});
  mocks.listAllPromoBanners.mockResolvedValue([]);
  mocks.error.mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(mocks.error);
});

describe("openBannerAdmin gate", () => {
  it("returns 404 without Clerk and never reads a session or rows", async () => {
    mocks.env.clerkPublishableKey = null;

    await expect(openBannerAdmin()).resolves.toEqual({ kind: "not-found" });
    expect(mocks.auth).not.toHaveBeenCalled();
    expect(mocks.listAllPromoBanners).not.toHaveBeenCalled();
  });

  it("redirects a signed-out visitor to sign-in with the return path", async () => {
    mocks.auth.mockResolvedValue({ userId: null });

    await expect(openBannerAdmin()).resolves.toEqual({
      kind: "redirect",
      href: "/sign-in?redirect_url=%2Fadmin%2Fbanners",
    });
    expect(mocks.requireAdmin).not.toHaveBeenCalled();
  });

  it("returns 404 for a signed-in non-admin", async () => {
    mocks.requireAdmin.mockResolvedValue(null);

    await expect(openBannerAdmin()).resolves.toEqual({ kind: "not-found" });
    expect(mocks.listAllPromoBanners).not.toHaveBeenCalled();
  });

  it("fails closed when the database is not configured", async () => {
    mocks.createAdminClient.mockReturnValue(null);

    await expect(openBannerAdmin()).resolves.toEqual({ kind: "unavailable" });
    expect(mocks.listAllPromoBanners).not.toHaveBeenCalled();
  });

  it("fails closed when loading rows fails, without exposing the error", async () => {
    mocks.listAllPromoBanners.mockRejectedValue(new Error("connection secret"));

    await expect(openBannerAdmin()).resolves.toEqual({ kind: "unavailable" });
    expect(mocks.error).toHaveBeenCalledTimes(1);
    expect(String(mocks.error.mock.calls[0][0])).not.toContain("connection secret");
  });

  it("returns every banner for an admin", async () => {
    const banners = [{ id: "bnr-1", title: "Hello" }];
    mocks.listAllPromoBanners.mockResolvedValue(banners);

    await expect(openBannerAdmin()).resolves.toEqual({ kind: "ready", banners });
  });
});
