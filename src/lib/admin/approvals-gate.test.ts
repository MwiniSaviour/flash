import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  env: { clerkPublishableKey: "pk_test" as string | null },
  auth: vi.fn(),
  requireAdmin: vi.fn(),
  createAdminClient: vi.fn(),
  listApplications: vi.fn(),
  signInHref: vi.fn((path: string) => `/sign-in?redirect_url=${encodeURIComponent(path)}`),
  error: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("@clerk/nextjs/server", () => ({ auth: mocks.auth }));
vi.mock("@/lib/env", () => ({ getEnv: () => mocks.env }));
vi.mock("@/lib/admin/auth", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/flash/admin-repository", () => ({
  listApplications: mocks.listApplications,
}));
vi.mock("@/lib/auth/return-to", () => ({ signInHref: mocks.signInHref }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: mocks.createAdminClient,
}));

import { openApprovalsAdmin } from "./approvals-gate";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.env.clerkPublishableKey = "pk_test";
  mocks.auth.mockResolvedValue({ userId: "admin-1" });
  mocks.requireAdmin.mockResolvedValue({
    id: "admin-1",
    name: "Admin",
    email: "a@example.com",
    avatarUrl: "",
  });
  mocks.createAdminClient.mockReturnValue({});
  mocks.listApplications.mockResolvedValue([]);
  mocks.error.mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(mocks.error);
});

describe("openApprovalsAdmin gate", () => {
  it("returns 404 without Clerk and never reads a session or rows", async () => {
    mocks.env.clerkPublishableKey = null;

    await expect(openApprovalsAdmin()).resolves.toEqual({ kind: "not-found" });
    expect(mocks.auth).not.toHaveBeenCalled();
    expect(mocks.listApplications).not.toHaveBeenCalled();
  });

  it("redirects a signed-out visitor to sign-in with the dashboard return path", async () => {
    mocks.auth.mockResolvedValue({ userId: null });

    await expect(openApprovalsAdmin()).resolves.toEqual({
      kind: "redirect",
      href: "/sign-in?redirect_url=%2Fadmin%2Fapprovals",
    });
    expect(mocks.requireAdmin).not.toHaveBeenCalled();
  });

  it("returns 404 for a signed-in non-admin", async () => {
    mocks.requireAdmin.mockResolvedValue(null);

    await expect(openApprovalsAdmin()).resolves.toEqual({ kind: "not-found" });
    expect(mocks.listApplications).not.toHaveBeenCalled();
  });

  it("fails closed when the database is not configured", async () => {
    mocks.createAdminClient.mockReturnValue(null);

    await expect(openApprovalsAdmin()).resolves.toEqual({ kind: "unavailable" });
    expect(mocks.listApplications).not.toHaveBeenCalled();
  });

  it("fails closed when loading applications fails, without exposing the error", async () => {
    mocks.listApplications.mockRejectedValue(new Error("connection secret"));

    await expect(openApprovalsAdmin()).resolves.toEqual({ kind: "unavailable" });
    expect(mocks.error).toHaveBeenCalledTimes(1);
    expect(String(mocks.error.mock.calls[0][0])).not.toContain("connection secret");
  });

  it("returns every application for an admin", async () => {
    const applications = [{ id: "biz-1", name: "Wa Kitchen", status: "pending" }];
    mocks.listApplications.mockResolvedValue(applications);

    await expect(openApprovalsAdmin()).resolves.toEqual({
      kind: "ready",
      applications,
    });
  });
});
