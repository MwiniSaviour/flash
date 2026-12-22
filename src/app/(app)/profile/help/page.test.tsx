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

import HelpPage from "./page";

afterEach(cleanup);

describe("Help & Support", () => {
  it("includes the blog link moved out of the removed footer", () => {
    render(<HelpPage />);

    expect(screen.getByRole("link", { name: "Blog" }).getAttribute("href")).toBe("/blog");
  });
});
