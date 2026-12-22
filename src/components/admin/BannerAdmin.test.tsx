// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  refresh: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  upload: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: mocks.refresh }),
}));
vi.mock("@/lib/admin/promo-actions", () => ({
  createPromoBanner: mocks.create,
  updatePromoBanner: mocks.update,
  deletePromoBanner: mocks.remove,
}));
vi.mock("@/lib/media/actions", () => ({
  uploadImageAction: mocks.upload,
}));

import type { PromoBanner } from "@/lib/flash/promo-banners";
import { BannerAdmin } from "./BannerAdmin";

const banner: PromoBanner = {
  id: "bnr-one",
  category: "app",
  title: "One app for Wa",
  body: "Tickets, food, rides and parcels in one place.",
  ctaLabel: "See ScalDive in Wa",
  ctaHref: "/wa",
  active: true,
  position: 0,
  createdAt: "2026-12-22T00:00:00.000Z",
  updatedAt: "2026-12-22T00:00:00.000Z",
};

function fillRequiredFields() {
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: "New flyer" } });
  fireEvent.change(screen.getByLabelText("Body"), { target: { value: "A short body." } });
  fireEvent.change(screen.getByLabelText("CTA label"), { target: { value: "Open" } });
  fireEvent.change(screen.getByLabelText("CTA link"), { target: { value: "/wa" } });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.create.mockResolvedValue({ ok: true });
  mocks.update.mockResolvedValue({ ok: true });
  mocks.remove.mockResolvedValue({ ok: true });
  mocks.upload.mockResolvedValue({
    ok: true,
    data: {
      url: "https://res.cloudinary.com/flash/image/upload/v1/flash/admin/promo/fresh.webp",
      publicId: "flash/admin/promo/fresh",
      bytes: 12,
      width: 1200,
      height: 675,
    },
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("BannerAdmin", () => {
  it("creates a banner from the editor, closes it and refreshes", async () => {
    render(<BannerAdmin banners={[]} />);

    fireEvent.click(screen.getByRole("button", { name: /New banner/ }));
    fillRequiredFields();
    fireEvent.click(screen.getByRole("button", { name: "Create banner" }));

    await waitFor(() => expect(mocks.create).toHaveBeenCalledTimes(1));
    expect(mocks.create.mock.calls[0][0]).toMatchObject({
      title: "New flyer",
      body: "A short body.",
      ctaLabel: "Open",
      ctaHref: "/wa",
      imageSrc: null,
      position: 0,
      active: true,
    });
    await waitFor(() => expect(screen.getByText("Banner created.")).toBeTruthy());
    expect(screen.queryByLabelText("Title")).toBeNull();
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });

  it("shows an error and unlocks the form when saving rejects", async () => {
    mocks.create.mockRejectedValue(new Error("network down"));
    render(<BannerAdmin banners={[]} />);

    fireEvent.click(screen.getByRole("button", { name: /New banner/ }));
    fillRequiredFields();
    fireEvent.click(screen.getByRole("button", { name: "Create banner" }));

    await waitFor(() => expect(screen.getByRole("alert").textContent).toContain("could not be saved"));
    expect(screen.queryByText("Banner created.")).toBeNull();
    expect((screen.getByRole("button", { name: "Create banner" }) as HTMLButtonElement).disabled).toBe(
      false,
    );
    expect(mocks.refresh).not.toHaveBeenCalled();
  });

  it("uploads a promo flyer into the editor and surfaces upload errors", async () => {
    render(<BannerAdmin banners={[]} />);
    fireEvent.click(screen.getByRole("button", { name: /New banner/ }));

    const input = screen.getByLabelText("Upload image");
    fireEvent.change(input, {
      target: { files: [new File(["flyer"], "flyer.png", { type: "image/png" })] },
    });

    await waitFor(() => expect(screen.getByText(/Flyer uploaded/)).toBeTruthy());
    expect(mocks.upload.mock.calls[0][1]).toBe("promo");
    expect(screen.getByLabelText("Replace image")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Banner preview" })).toBeTruthy();

    mocks.upload.mockResolvedValue({ ok: false, error: "Only an administrator can upload." });
    fireEvent.change(screen.getByLabelText("Replace image"), {
      target: { files: [new File(["flyer"], "second.png", { type: "image/png" })] },
    });

    await waitFor(() =>
      expect(screen.getByRole("alert").textContent).toContain("Only an administrator"),
    );
  });

  it("deletes after confirmation and refreshes the list", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<BannerAdmin banners={[banner]} />);

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Delete/ }));
    });

    expect(mocks.remove).toHaveBeenCalledWith("bnr-one");
    await waitFor(() => expect(screen.getByText("Banner deleted.")).toBeTruthy());
    expect(mocks.refresh).toHaveBeenCalledTimes(1);
  });
});
