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

import { operator } from "@/lib/legal/entity";
import { SiteFooter } from "./SiteFooter";

afterEach(cleanup);

describe("SiteFooter", () => {
  it("keeps only the brand link and the single Blog link", () => {
    render(<SiteFooter />);

    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual(["/", "/blog"]);
    expect(screen.getByRole("link", { name: /Blog/ }).getAttribute("href")).toBe("/blog");
  });

  it("removes the old four-column link map", () => {
    render(<SiteFooter />);

    for (const heading of ["Services", "ScalDive", "Explore", "Legal"]) {
      expect(screen.queryByRole("heading", { name: heading })).toBeNull();
    }
    for (const label of [
      "Event tickets in Wa",
      "About ScalDive",
      "Browse events",
      "Terms of Use",
    ]) {
      expect(screen.queryByRole("link", { name: label })).toBeNull();
    }
  });

  it("keeps the brand description, operator details and city line", () => {
    const { container } = render(<SiteFooter />);
    const text = container.textContent ?? "";

    expect(text).toContain("Event tickets, food delivery, rides and parcel delivery");
    expect(text).toContain(operator.address);
    expect(text).toContain(operator.telephone);
    expect(text).toContain(`© ${new Date().getFullYear()} ScalMint`);
    expect(text).toContain("Wa, Upper West Region");
  });
});
