// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Business } from "@/lib/flash/types";

const state = vi.hoisted(() => ({
  businesses: [] as Business[],
  kitchens: [] as unknown[],
  events: [] as unknown[],
  canOpen: true,
  eventReads: 0,
  kitchenReads: 0,
}));

const redirect = vi.hoisted(() =>
  vi.fn((href: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { href });
  }),
);
const notFound = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
);

vi.mock("next/navigation", () => ({ redirect, notFound }));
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
vi.mock("@/components/dashboard/ConsoleShell", () => ({
  ConsoleShell: ({ children }: { children: ReactNode }) => (
    <div data-testid="shell">{children}</div>
  ),
}));
vi.mock("@/components/dashboard/ConsoleTopbar", () => ({
  ConsoleTopbar: ({ businesses = [] }: { businesses?: Business[] }) => (
    <div data-testid="topbar" data-businesses={businesses.length} />
  ),
}));
vi.mock("@/components/dashboard/SellerProducts", () => ({
  SellerProducts: ({
    events,
    restaurants,
    kinds = [],
  }: {
    events: unknown[];
    restaurants: unknown[];
    kinds?: string[];
  }) => (
    <div
      data-testid="seller-products"
      data-events={events.length}
      data-restaurants={restaurants.length}
      data-kinds={kinds.join(",")}
    />
  ),
}));
vi.mock("@/components/dashboard/NotificationInbox", () => ({
  NotificationInbox: () => <div data-testid="inbox" />,
}));
vi.mock("@/components/dashboard/BusinessDeleteManager", () => ({
  BusinessDeleteManager: ({ businesses }: { businesses: Business[] }) => (
    <div data-testid="delete-manager" data-count={businesses.length} />
  ),
}));
vi.mock("@/lib/notifications/inbox", () => ({
  getBusinessNotifications: async () => [],
}));
vi.mock("@/lib/flash/console-access", () => ({
  canOpenBusinessConsole: async () => state.canOpen,
  readConsoleBusinesses: async () => state.businesses,
}));
vi.mock("@/lib/flash/repository", () => ({
  listBusinesses: async () => state.businesses,
  listMyKitchens: async () => {
    state.kitchenReads += 1;
    return state.kitchens;
  },
  listMyEvents: async () => {
    state.eventReads += 1;
    return state.events;
  },
}));

import DashboardPage from "./page";
import BusinessesPage from "./businesses/page";
import ProductsPage from "./products/page";
import BusinessNotificationsPage from "./notifications/page";
import RestaurantConsoleIndex from "./restaurant/page";
import EventsConsoleIndex from "./events/page";

afterEach(cleanup);

function business(
  id: string,
  kind: Business["kind"],
  status: Business["status"] = "approved",
): Business {
  return {
    id,
    userId: "user-1",
    kind,
    name: id,
    email: "",
    phone: "",
    neighbourhood: "",
    city: "",
    about: "",
    status,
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

const kitchen = business("kitchen-1", "restaurant");
const secondKitchen = business("kitchen-2", "restaurant", "pending");
const events = business("events-1", "events", "declined");
const driver = business("driver-1", "driver");

async function redirectTarget(run: () => Promise<unknown>): Promise<string> {
  try {
    await run();
  } catch (error) {
    expect(error).toMatchObject({ message: "NEXT_REDIRECT" });
    return (error as { href: string }).href;
  }
  throw new Error("Expected the route to redirect");
}

async function notFoundTarget(run: () => Promise<unknown>): Promise<void> {
  try {
    await run();
  } catch (error) {
    expect(error).toMatchObject({ message: "NEXT_NOT_FOUND" });
    return;
  }
  throw new Error("Expected the route to call notFound()");
}

beforeEach(() => {
  state.businesses = [];
  state.kitchens = [];
  state.events = [];
  state.canOpen = true;
  state.eventReads = 0;
  state.kitchenReads = 0;
  vi.clearAllMocks();
});

describe("console route guards", () => {
  it("redirects the hub to apply for zero console businesses, even with a driver", async () => {
    state.businesses = [driver];

    await expect(redirectTarget(() => DashboardPage())).resolves.toBe("/business/apply");
  });

  it("redirects the hub straight to a single pending console", async () => {
    state.businesses = [driver, secondKitchen];

    await expect(redirectTarget(() => DashboardPage())).resolves.toBe(
      "/dashboard/restaurant/kitchen-2",
    );
  });

  it("renders the multi-console hub with its topbar businesses and My products action", async () => {
    state.businesses = [kitchen, secondKitchen, events, driver];
    state.kitchens = [{}];
    state.events = [{}];
    render(await DashboardPage());

    expect(screen.getByTestId("topbar").getAttribute("data-businesses")).toBe("4");
    const productsLink = screen.getByRole("link", { name: "My products" });
    expect(productsLink.getAttribute("href")).toBe("/dashboard/products");
    expect(screen.getByRole("link", { name: "Run another kind of business" })).toBeTruthy();
  });

  it("renders the businesses manager for a driver-only account without redirecting", async () => {
    state.businesses = [driver];
    render(await BusinessesPage());

    expect(screen.getByTestId("topbar").getAttribute("data-businesses")).toBe("1");
    expect(screen.getByTestId("delete-manager").getAttribute("data-count")).toBe("1");
    expect(redirect).not.toHaveBeenCalled();
  });

  it("keeps the products gate and redirects zero or one consoles before rendering", async () => {
    state.canOpen = false;
    await notFoundTarget(() => ProductsPage());

    state.canOpen = true;
    state.businesses = [driver];
    await expect(redirectTarget(() => ProductsPage())).resolves.toBe("/business/apply");

    state.businesses = [driver, secondKitchen];
    await expect(redirectTarget(() => ProductsPage())).resolves.toBe(
      "/dashboard/restaurant/kitchen-2",
    );
  });

  it("renders products only for the console kinds a multi-console account owns", async () => {
    state.businesses = [kitchen, secondKitchen];
    state.kitchens = [{}, {}];
    state.events = [{}, {}];
    const view = render(await ProductsPage());

    const products = screen.getByTestId("seller-products");
    expect(products.getAttribute("data-restaurants")).toBe("2");
    expect(products.getAttribute("data-events")).toBe("0");
    expect(products.getAttribute("data-kinds")).toBe("restaurant");
    expect(state.kitchenReads).toBe(1);
    expect(state.eventReads).toBe(0);
    expect(screen.getByTestId("topbar").getAttribute("data-businesses")).toBe("2");
    view.unmount();

    state.businesses = [kitchen, events];
    state.events = [{}, {}];
    render(await ProductsPage());
    expect(screen.getByTestId("seller-products").getAttribute("data-restaurants")).toBe("2");
    expect(screen.getByTestId("seller-products").getAttribute("data-events")).toBe("2");
    expect(screen.getByTestId("seller-products").getAttribute("data-kinds")).toBe(
      "restaurant,events",
    );
    expect(state.eventReads).toBe(1);
  });

  it("guards notifications and shows the back link for the console count", async () => {
    state.businesses = [driver];
    await expect(redirectTarget(() => BusinessNotificationsPage())).resolves.toBe(
      "/business/apply",
    );

    state.businesses = [driver, kitchen];
    const single = render(await BusinessNotificationsPage());
    expect(screen.getByTestId("topbar").getAttribute("data-businesses")).toBe("2");
    expect(screen.getByRole("link", { name: "Back to your console" }).getAttribute("href")).toBe(
      "/dashboard/restaurant/kitchen-1",
    );
    expect(screen.getByTestId("inbox")).toBeTruthy();
    single.unmount();

    state.businesses = [kitchen, events];
    render(await BusinessNotificationsPage());
    expect(screen.getByRole("link", { name: "Back to business hub" }).getAttribute("href")).toBe(
      "/dashboard",
    );
  });

  it("defers kind index redirects to the shared console count policy", async () => {
    await expect(redirectTarget(() => RestaurantConsoleIndex())).resolves.toBe(
      "/business/apply",
    );

    state.businesses = [events];
    await expect(redirectTarget(() => RestaurantConsoleIndex())).resolves.toBe(
      "/dashboard/events/events-1",
    );
    await expect(redirectTarget(() => EventsConsoleIndex())).resolves.toBe(
      "/dashboard/events/events-1",
    );

    state.businesses = [kitchen, events];
    await expect(redirectTarget(() => RestaurantConsoleIndex())).resolves.toBe("/dashboard");
    await expect(redirectTarget(() => EventsConsoleIndex())).resolves.toBe("/dashboard");
  });
});
