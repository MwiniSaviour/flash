// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const navigation = vi.hoisted(() => ({ pathname: "/dashboard" }));

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
}));
vi.mock("@/components/flash/BottomNav", () => ({
  BottomNav: () => <nav aria-label="Primary" />,
}));

import { ConsoleRootNav } from "./ConsoleRootNav";

afterEach(cleanup);

describe("ConsoleRootNav", () => {
  it("hides the consumer bottom bar inside the business dashboard", () => {
    navigation.pathname = "/dashboard/restaurant/business-1/settlement";
    render(<ConsoleRootNav />);

    expect(screen.queryByRole("navigation", { name: "Primary" })).toBeNull();
  });

  it("keeps the consumer bottom bar on console routes outside the dashboard", () => {
    navigation.pathname = "/business/apply";
    render(<ConsoleRootNav />);

    expect(screen.getByRole("navigation", { name: "Primary" })).toBeTruthy();
  });
});
