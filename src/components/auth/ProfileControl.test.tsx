// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { FlashUser } from "@/lib/flash/types";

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
vi.mock("next/navigation", () => ({
  usePathname: () => "/",
}));
vi.mock("@/lib/auth/session", () => ({
  useSession: () => ({
    demo: false,
    loading: false,
    user: {
      id: "user_clerk",
      name: "Clerk Display",
      email: "clerk@example.com",
      avatarUrl: "/clerk.jpg",
      memberSince: "Today",
      notificationsEnabled: false,
    },
  }),
}));

import { ProfileControl } from "./ProfileControl";

const backendUser: FlashUser = {
  id: "user_backend",
  name: "Backend Display",
  email: "backend@example.com",
  avatarUrl: "/backend.jpg",
  memberSince: "March 2025",
  notificationsEnabled: true,
};

afterEach(cleanup);

describe("ProfileControl shared backend identity", () => {
  it("renders the backend profile identity in the top-bar row variant", () => {
    render(<ProfileControl user={backendUser} variant="row" />);

    expect(screen.getByText("Backend Display")).toBeTruthy();
    expect(screen.queryByText("Clerk Display")).toBeNull();
    expect(
      screen.getByAltText("Backend Display's profile photo").getAttribute("src"),
    ).toBe("/backend.jpg");
  });

  it("renders the backend profile identity in the avatar variant", () => {
    render(<ProfileControl user={backendUser} />);

    expect(
      screen.getByAltText("Backend Display's profile photo").getAttribute("src"),
    ).toBe("/backend.jpg");
  });
});
