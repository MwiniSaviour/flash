// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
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

import BlogPage, { metadata } from "./page";

const PREVIOUS_FOOTER_LINKS = [
  "/event-tickets-wa",
  "/food-delivery-wa",
  "/ride-hailing-wa",
  "/parcel-delivery-wa",
  "/things-to-do-in-wa",
  "/wa",
  "/about",
  "/how-it-works",
  "/for-business",
  "/contact",
  "/faq",
  "/events",
  "/food",
  "/ride",
  "/parcel",
  "/search",
  "/terms",
  "/privacy",
  "/cookies",
  "/refunds",
  "/business-terms",
  "/data-deletion",
  "/data-safety",
];

afterEach(cleanup);

describe("/blog index", () => {
  it("lists every previous footer destination as an independent link", () => {
    render(<BlogPage />);

    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(hrefs).toHaveLength(PREVIOUS_FOOTER_LINKS.length);
    expect([...hrefs].sort()).toEqual([...PREVIOUS_FOOTER_LINKS].sort());
  });

  it("groups links under Services, ScalDive, Explore and Legal with the original counts", () => {
    render(<BlogPage />);

    const groups: [string, number][] = [
      ["Services", 5],
      ["ScalDive", 6],
      ["Explore", 5],
      ["Legal", 7],
    ];
    for (const [name, count] of groups) {
      const section = screen.getByRole("region", { name });
      expect(within(section).getAllByRole("listitem")).toHaveLength(count);
    }
  });

  it("renders a title, explanation and linked structured data", () => {
    const { container } = render(<BlogPage />);

    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("ScalDive blog");
    expect(container.textContent).toContain("index of ScalDive services");
    const jsonLd = container.querySelector('script[type="application/ld+json"]');
    expect(jsonLd?.textContent).toContain("CollectionPage");
    expect(jsonLd?.textContent).toContain("BreadcrumbList");
    expect(jsonLd?.textContent).toContain('"numberOfItems":23');
  });

  it("is indexable with a canonical /blog path", () => {
    expect(metadata.alternates?.canonical).toBe("/blog");
    expect(metadata.robots).toEqual({ index: true, follow: true });
  });
});
