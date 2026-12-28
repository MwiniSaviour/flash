// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Business } from "@/lib/flash/types";

const navigation = vi.hoisted(() => ({ pathname: "/dashboard/restaurant/kitchen-1" }));

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
}));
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
vi.mock("@/components/auth/ProfileControl", () => ({
  ProfileControl: () => <div data-testid="profile" />,
}));
vi.mock("@/lib/flash/public-reads", () => ({
  publicReads: { currentUser: async () => null },
}));
vi.mock("@/lib/notifications/inbox", () => ({
  getBusinessUnreadCount: async () => 0,
}));

import { BusinessSwitcher } from "./BusinessSwitcher";
import { ConsoleBottomNav } from "./ConsoleBottomNav";
import { ConsoleMobileNav } from "./ConsoleMobileNav";
import { ConsoleShell } from "./ConsoleShell";
import { ConsoleTopbar } from "./ConsoleTopbar";

afterEach(cleanup);

function business(id: string, kind: Business["kind"], name = id): Business {
  return {
    id,
    userId: "user-1",
    kind,
    name,
    email: "",
    phone: "",
    neighbourhood: "",
    city: "",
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

const kitchen = business("kitchen-1", "restaurant", "Ama's Kitchen");
const pendingKitchen = business("kitchen-2", "restaurant", "Test Kitchen With A Very Long Name");
const events = business("events-1", "events", "Accra Live");
const driver = business("driver-1", "driver", "Kofi Driver");

describe("console navigation cleanup", () => {
  it("removes hub links and the switcher from the desktop sidebar", () => {
    render(
      <ConsoleShell kind="restaurant" businessId="kitchen-1">
        <p>Console content</p>
      </ConsoleShell>,
    );

    expect(screen.queryByRole("link", { name: "Business hub" })).toBeNull();
    expect(screen.queryByRole("link", { name: "My products" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Notifications" })).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Switch business" })).toBeNull();
    expect(screen.getByRole("navigation", { name: "Console sections" })).toBeTruthy();
  });

  it("renders only the brand link in the sidebar on hub pages", () => {
    navigation.pathname = "/dashboard";
    render(
      <ConsoleShell>
        <p>Hub question</p>
      </ConsoleShell>,
    );

    expect(screen.getAllByRole("link")).toHaveLength(1);
    expect(screen.getByRole("link", { name: "ScalDive — home" })).toBeTruthy();
  });

  it("removes hub links and the switcher from the mobile drawer", () => {
    navigation.pathname = "/dashboard/restaurant/kitchen-1";
    render(<ConsoleMobileNav kind="restaurant" businessId="kitchen-1" />);

    fireEvent.click(screen.getByRole("button", { name: "Open console menu" }));
    const dialog = screen.getByRole("dialog", { name: "Kitchen console" });
    expect(within(dialog).queryByRole("link", { name: "Business hub" })).toBeNull();
    expect(within(dialog).queryByRole("link", { name: "My products" })).toBeNull();
    expect(within(dialog).queryByRole("link", { name: "Notifications" })).toBeNull();
    expect(within(dialog).queryByRole("navigation", { name: "Switch business" })).toBeNull();
    expect(within(dialog).getAllByRole("link")).toHaveLength(6);
  });

  it("renders no bottom navigation on hub-style pages without a console", () => {
    const { container } = render(<ConsoleBottomNav />);

    expect(container.innerHTML).toBe("");
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("renders only the current console tabs in the mobile bottom navigation", () => {
    navigation.pathname = "/dashboard/restaurant/kitchen-1";
    render(<ConsoleBottomNav kind="restaurant" businessId="kitchen-1" />);

    const nav = screen.getByRole("navigation", { name: "Kitchen console sections" });
    expect(within(nav).queryByRole("link", { name: /Business|Products|Alerts/ })).toBeNull();
    expect(within(nav).getByRole("link", { name: "Overview" })).toBeTruthy();
    expect(within(nav).getByRole("link", { name: "Payments" })).toBeTruthy();
  });
});

describe("BusinessSwitcher", () => {
  it("renders nothing below two console businesses", () => {
    const { container } = render(
      <BusinessSwitcher businesses={[driver, kitchen]} currentId="kitchen-1" />,
    );

    expect(container.innerHTML).toBe("");
  });

  it("renders one pill with console segments, kind icons, and the active segment", () => {
    render(
      <BusinessSwitcher
        businesses={[driver, kitchen, pendingKitchen, events]}
        currentId="kitchen-2"
      />,
    );

    const nav = screen.getByRole("navigation", { name: "Switch business" });
    expect(nav.children).toHaveLength(1);
    const pill = nav.children[0] as HTMLElement;
    expect(pill.className).toContain("rounded-full");

    const kitchenLink = screen.getByRole("link", { name: "Ama's Kitchen" });
    const currentLink = screen.getByRole("link", {
      name: "Test Kitchen With A Very Long Name",
    });
    const eventsLink = screen.getByRole("link", { name: "Accra Live" });

    expect(kitchenLink.getAttribute("href")).toBe("/dashboard/restaurant/kitchen-1");
    expect(eventsLink.getAttribute("href")).toBe("/dashboard/events/events-1");
    expect(screen.queryByRole("link", { name: "Kofi Driver" })).toBeNull();
    expect(kitchenLink.querySelector("svg")?.getAttribute("class")).toContain("lucide-soup");
    expect(eventsLink.querySelector("svg")?.getAttribute("class")).toContain("lucide-ticket");
    expect(currentLink.getAttribute("aria-current")).toBe("page");
    expect(currentLink.className).toContain("bg-brand-solid");
    expect(currentLink.className).toContain("text-brand-fg");
    expect(currentLink.getAttribute("title")).toBe("Test Kitchen With A Very Long Name");
    expect(kitchenLink.getAttribute("aria-current")).toBeNull();
  });

  it("marks no segment current when currentId is absent or unknown", () => {
    const { rerender } = render(
      <BusinessSwitcher businesses={[kitchen, events]} currentId={undefined} />,
    );

    expect(screen.getByRole("link", { name: "Ama's Kitchen" }).getAttribute("aria-current")).toBeNull();
    expect(screen.getByRole("link", { name: "Accra Live" }).getAttribute("aria-current")).toBeNull();

    rerender(<BusinessSwitcher businesses={[kitchen, events]} currentId="unknown" />);
    expect(screen.getByRole("link", { name: "Ama's Kitchen" }).getAttribute("aria-current")).toBeNull();
  });
});

describe("ConsoleTopbar", () => {
  it("places the compact switcher before manage, notifications and profile", async () => {
    navigation.pathname = "/dashboard/restaurant/kitchen-1";
    const { container } = render(
      await ConsoleTopbar({
        name: "Ama's Kitchen",
        kind: "restaurant",
        businessId: "kitchen-1",
        businesses: [kitchen, events],
        currentId: "kitchen-1",
      }),
    );

    const switcher = screen.getByRole("navigation", { name: "Switch business" });
    const manage = screen.getByRole("link", { name: "Manage businesses" });
    const bell = screen.getByRole("link", { name: "Notifications" });
    const profile = screen.getByTestId("profile");
    const ordered = Array.from(
      container.querySelectorAll(
        "nav[aria-label='Switch business'], a[aria-label='Manage businesses'], a[aria-label^='Notifications'], [data-testid='profile']",
      ),
    );
    const actions = container.querySelector("[data-console-actions]");
    expect(ordered).toEqual([switcher, manage, bell, profile]);
    expect(manage.getAttribute("href")).toBe("/dashboard/businesses");
    expect(actions).not.toBeNull();
    expect(actions?.className).toContain("contents");
    expect(actions?.className).toContain("lg:flex");
    expect(actions?.contains(switcher)).toBe(true);
    expect(actions?.contains(bell)).toBe(true);
    expect(actions?.contains(profile)).toBe(true);
    expect(switcher.className).toContain("w-full");
    expect(switcher.className).toContain("lg:w-auto");
  });

  it("does not render a switcher for a single-console account", async () => {
    render(
      await ConsoleTopbar({
        name: "Ama's Kitchen",
        kind: "restaurant",
        businessId: "kitchen-1",
        businesses: [driver, kitchen],
        currentId: "kitchen-1",
      }),
    );

    expect(screen.queryByRole("navigation", { name: "Switch business" })).toBeNull();
    expect(screen.getByRole("link", { name: "Notifications" })).toBeTruthy();
  });
});
