// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  decide: vi.fn(),
  refresh: vi.fn(),
  notify: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mocks.refresh }),
}));
vi.mock("@/lib/admin/actions", () => ({
  decideApplication: mocks.decide,
}));
vi.mock("@/components/flash/ToastProvider", () => ({
  useToast: () => mocks.notify,
}));

import type { AdminApplication } from "@/lib/flash/admin-repository";
import { ApplicationTable } from "./ApplicationTable";

const pending: AdminApplication = {
  id: "biz-pending",
  name: "Wa Kitchen",
  kind: "restaurant",
  status: "pending",
  neighbourhood: "Wa Central",
  createdAt: "2026-12-21T10:00:00.000Z",
};

const approved: AdminApplication = {
  id: "biz-approved",
  name: "Wa Events",
  kind: "events",
  status: "approved",
  neighbourhood: "Wa Municipal",
  createdAt: "2026-12-20T10:00:00.000Z",
  decidedAt: "2026-12-20T12:00:00.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.decide.mockResolvedValue({ ok: true });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("ApplicationTable", () => {
  it("offers decisions only for pending applications and approves in place", async () => {
    render(<ApplicationTable rows={[approved, pending]} />);

    expect(screen.getByText("Wa Kitchen")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Approve" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Decline" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Approve" }));

    await waitFor(() => {
      expect(mocks.decide).toHaveBeenCalledWith("biz-pending", "approved");
    });
    await waitFor(() => {
      expect(screen.getAllByText("Approved").length).toBe(2);
    });
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
  });

  it("keeps the row pending and reports a failed decision", async () => {
    mocks.decide.mockResolvedValue({
      ok: false,
      error: "The decision could not be saved.",
    });

    render(<ApplicationTable rows={[pending]} />);

    fireEvent.click(screen.getByRole("button", { name: "Decline" }));

    await waitFor(() => {
      expect(mocks.notify).toHaveBeenCalledWith("The decision could not be saved.");
    });
    expect(screen.getByRole("button", { name: "Approve" })).toBeTruthy();
    expect(screen.getByText("Under review")).toBeTruthy();
  });

  it("shows a clear empty state", () => {
    render(<ApplicationTable rows={[]} />);

    expect(screen.getByText("No applications yet.")).toBeTruthy();
  });
});
