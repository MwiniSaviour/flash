// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Business } from "@/lib/flash/types";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
  notify: vi.fn(),
  archiveBusinesses: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push, refresh: mocks.refresh }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock("@/components/flash/ToastProvider", () => ({
  useToast: () => mocks.notify,
}));
vi.mock("@/lib/flash/business-actions", () => ({
  archiveBusinesses: mocks.archiveBusinesses,
}));
vi.mock("./ConsoleHeader", () => ({
  ConsoleHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

import { BusinessDeleteManager } from "./BusinessDeleteManager";

function business(id: string, name: string): Business {
  return {
    id,
    userId: "user-1",
    kind: "restaurant",
    name,
    email: "",
    phone: "",
    neighbourhood: "Osu",
    city: "Accra",
    about: "",
    status: "approved",
    createdAt: "2026-12-23T00:00:00.000Z",
    settlement: {
      configured: false,
      verified: false,
      type: null,
      bankCode: "",
      accountLast4: "",
    },
  };
}

const businesses = [business("biz-1", "Ama's Kitchen"), business("biz-2", "Nana's Kitchen")];

beforeEach(() => {
  mocks.push.mockReset();
  mocks.refresh.mockReset();
  mocks.notify.mockReset();
  mocks.archiveBusinesses.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe("BusinessDeleteManager", () => {
  it("focuses Cancel, counts down 30 seconds, expires and resets on reopen", () => {
    vi.useFakeTimers();
    render(<BusinessDeleteManager businesses={businesses} />);

    fireEvent.click(screen.getByRole("button", { name: "Delete all businesses" }));

    const cancel = screen.getByRole("button", { name: "Cancel" });
    expect(document.activeElement).toBe(cancel);
    expect(screen.getByText("This window closes in 30 seconds.")).toBeTruthy();

    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(screen.getByText("This window closes in 29 seconds.")).toBeTruthy();

    for (let second = 0; second < 29; second += 1) {
      act(() => {
        vi.advanceTimersByTime(1000);
      });
    }
    expect(
      screen.getByText(
        "This confirmation expired. Close this dialog and open it again to delete.",
      ),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete business" })).toHaveProperty(
      "disabled",
      true,
    );

    fireEvent.click(cancel);
    fireEvent.click(screen.getByRole("button", { name: "Delete all businesses" }));

    expect(screen.getByText("This window closes in 30 seconds.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Delete business" })).toHaveProperty(
      "disabled",
      false,
    );
  });

  it("confirms with explicit true and sends the last-business owner to apply", async () => {
    mocks.archiveBusinesses.mockResolvedValue({
      ok: true,
      data: { archivedIds: ["biz-1"], remaining: 0 },
    });
    render(<BusinessDeleteManager businesses={[businesses[0]]} />);

    fireEvent.click(screen.getAllByRole("button", { name: "Delete" })[0]);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Delete business" }));
    });

    expect(mocks.archiveBusinesses).toHaveBeenCalledWith({
      businessIds: ["biz-1"],
      confirm: true,
    });
    expect(mocks.push).toHaveBeenCalledWith("/business/apply");
    expect(mocks.refresh).toHaveBeenCalled();
  });

  it("keeps the dialog open and reports an archive error", async () => {
    mocks.archiveBusinesses.mockResolvedValue({
      ok: false,
      error: "That business is not yours to manage.",
    });
    render(<BusinessDeleteManager businesses={[businesses[0]]} />);

    fireEvent.click(screen.getAllByRole("button", { name: "Delete" })[0]);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Delete business" }));
    });

    expect(mocks.notify).toHaveBeenCalledWith("That business is not yours to manage.");
    expect(mocks.push).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });
});
