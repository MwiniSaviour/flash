// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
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

import { HeroCarousel, type HeroSlide } from "./HeroCarousel";

const slide: HeroSlide = {
  id: "show",
  kind: "event",
  badge: "Trending event",
  title: "Show",
  meta: "Wa · Tomorrow",
  price: "from GHC20",
  image: { src: "/assets/images/event-sunset-live.jpg", alt: "A crowd at sunset" },
  href: "/events/show",
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("HeroCarousel", () => {
  it("uses the supplied region label instead of hardcoding Wa", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    );

    render(<HeroCarousel slides={[slide]} ariaLabel="Trending in Accra" />);

    expect(screen.getByRole("region", { name: "Trending in Accra" })).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Trending in Wa" })).toBeNull();
  });
});
