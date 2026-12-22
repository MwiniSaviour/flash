// @vitest-environment jsdom
import type { ReactNode } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
}));

import type { PromoBanner } from "@/lib/flash/promo-banners";
import { SideRailPromo } from "./SideRailPromo";

const banners: PromoBanner[] = [
  {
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
  },
  {
    id: "bnr-two",
    category: "update",
    title: "Wa first",
    body: "We are onboarding Wa venues, kitchens and drivers first.",
    ctaLabel: "How it works",
    ctaHref: "https://scalmint.com/how-it-works",
    image: {
      src: "https://res.cloudinary.com/flash/image/upload/v1/flash/admin_1/promo/flyer.webp",
      alt: "A flyer showing the ScalDive services",
    },
    imagePublicId: "flash/admin_1/promo/flyer",
    active: true,
    position: 1,
    createdAt: "2026-12-22T00:00:00.000Z",
    updatedAt: "2026-12-22T00:00:00.000Z",
  },
  {
    id: "bnr-three",
    category: "affiliate",
    title: "Know a Wa business?",
    body: "Point venues, kitchens and drivers to ScalDive.",
    ctaLabel: "For businesses",
    ctaHref: "/for-business",
    active: true,
    position: 2,
    createdAt: "2026-12-22T00:00:00.000Z",
    updatedAt: "2026-12-22T00:00:00.000Z",
  },
];

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("SideRailPromo", () => {
  it("renders nothing without banners", () => {
    const { container } = render(<SideRailPromo banners={[]} />);
    expect(container.childElementCount).toBe(0);
  });

  it("shows the first banner with category, copy and controls", () => {
    render(<SideRailPromo banners={banners} />);

    expect(screen.getByRole("heading", { name: "Promotions" })).toBeTruthy();
    expect(screen.getByText("One app for Wa")).toBeTruthy();
    expect(screen.getByText("Tickets, food, rides and parcels in one place.")).toBeTruthy();
    expect(screen.getByText("App")).toBeTruthy();
    expect(screen.getByText("1 / 3")).toBeTruthy();
    expect(screen.getByRole("link", { name: /See ScalDive in Wa/ }).getAttribute("href")).toBe("/wa");
    expect(screen.getByRole("button", { name: "Previous promotion" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Next promotion" })).toBeTruthy();
    expect(screen.getAllByRole("button", { name: /Show promotion/ })).toHaveLength(3);
  });

  it("moves between banners with the arrow and dot controls", () => {
    render(<SideRailPromo banners={banners} />);

    fireEvent.click(screen.getByRole("button", { name: "Next promotion" }));
    expect(screen.getByText("Wa first")).toBeTruthy();
    expect(screen.getByText("Update")).toBeTruthy();
    expect(screen.getByText("2 / 3")).toBeTruthy();
    expect(screen.getByRole("img", { name: "A flyer showing the ScalDive services" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Next promotion" }));
    expect(screen.getByText("Know a Wa business?")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Next promotion" }));
    expect(screen.getByText("One app for Wa")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Previous promotion" }));
    expect(screen.getByText("Know a Wa business?")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Show promotion 2: Wa first" }));
    expect(screen.getByText("Wa first")).toBeTruthy();
  });

  it("opens external CTAs in a new tab and keeps internal ones in place", () => {
    render(<SideRailPromo banners={banners} />);
    fireEvent.click(screen.getByRole("button", { name: "Next promotion" }));

    const external = screen.getByRole("link", { name: /How it works/ });
    expect(external.getAttribute("target")).toBe("_blank");
    expect(external.getAttribute("rel")).toBe("noopener noreferrer");

    fireEvent.click(screen.getByRole("button", { name: "Next promotion" }));
    const internal = screen.getByRole("link", { name: /For businesses/ });
    expect(internal.getAttribute("target")).toBeNull();
  });

  it("auto-advances while visible and pauses on hover", () => {
    vi.useFakeTimers();
    render(<SideRailPromo banners={banners} />);

    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(screen.getByText("Wa first")).toBeTruthy();

    const carousel = screen.getByRole("region", { name: "Promotions" });
    fireEvent.mouseEnter(carousel);
    act(() => {
      vi.advanceTimersByTime(12000);
    });
    expect(screen.getByText("Wa first")).toBeTruthy();

    fireEvent.mouseLeave(carousel);
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(screen.getByText("Know a Wa business?")).toBeTruthy();
  });

  it("stays paused while focus remains inside even after the pointer leaves", () => {
    vi.useFakeTimers();
    render(<SideRailPromo banners={banners} />);

    const carousel = screen.getByRole("region", { name: "Promotions" });
    const next = screen.getByRole("button", { name: "Next promotion" });
    act(() => {
      next.focus();
    });
    fireEvent.mouseEnter(carousel);
    fireEvent.mouseLeave(carousel);
    act(() => {
      vi.advanceTimersByTime(12000);
    });
    expect(screen.getByText("One app for Wa")).toBeTruthy();

    act(() => {
      next.blur();
    });
    act(() => {
      vi.advanceTimersByTime(6000);
    });
    expect(screen.getByText("Wa first")).toBeTruthy();
  });

  it("does not auto-advance when reduced motion is requested", () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation((query: string) => ({
        matches: query === "(prefers-reduced-motion: reduce)",
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );

    render(<SideRailPromo banners={banners} />);
    act(() => {
      vi.advanceTimersByTime(18000);
    });
    expect(screen.getByText("One app for Wa")).toBeTruthy();
  });
});
