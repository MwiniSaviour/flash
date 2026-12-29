// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children?: ReactNode }) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/auth/SignInGate", () => ({
  SignInGate: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock("@/components/events/SoldOutRequest", () => ({
  SoldOutRequest: () => null,
}));
vi.mock("@/lib/cart", () => ({
  useCart: () => ({ addTicket: vi.fn() }),
}));

import type { Event } from "@/lib/flash/types";

import { EventDetail } from "./EventDetail";

const event: Event = {
  id: "evt-1",
  slug: "jazz-night",
  title: "Jazz Night",
  subtitle: "Live band • Late bar",
  description: "Long description",
  venue: "Alliance Française",
  neighbourhood: "Osu",
  city: "Accra",
  distanceKm: 2.4,
  date: "2026-12-20",
  startTime: "19:00",
  endTime: "23:00",
  image: { src: "/assets/images/event-jazz.jpg", alt: "A jazz band on stage" },
  categories: ["Music"],
  featured: true,
  trending: false,
  live: false,
  priceFrom: 50,
  tiers: [
    {
      id: "tier-1",
      name: "General Admission",
      description: "",
      price: 50,
      perks: [],
      available: 100,
    },
  ],
  going: 0,
  capacity: 100,
};

afterEach(cleanup);

describe("EventDetail", () => {
  it("shows the short description above the ticket section", () => {
    render(<EventDetail event={event} />);

    const subtitle = screen.getByText("Live band • Late bar");
    const tickets = screen.getByRole("heading", { name: "Choose your tickets" });

    expect(
      subtitle.compareDocumentPosition(tickets) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("does not leave an empty short-description line behind", () => {
    render(<EventDetail event={{ ...event, subtitle: "" }} />);

    expect(screen.queryByText("Live band • Late bar")).toBeNull();
    expect(screen.getByRole("heading", { name: "Choose your tickets" })).toBeTruthy();
  });

  it("shows the full date range for a multi-day event", () => {
    render(<EventDetail event={{ ...event, endDate: "2026-12-22" }} />);

    expect(screen.getByText("Sun 20 Dec – Tue 22 Dec")).toBeTruthy();
  });

  it("treats an unlimited tier as on sale even with zero available", () => {
    render(
      <EventDetail
        event={{
          ...event,
          tiers: [{ ...event.tiers[0], available: 0, unlimited: true }],
        }}
      />,
    );

    expect(screen.getByText("Unlimited tickets")).toBeTruthy();
    expect(screen.queryByText("Sold out")).toBeNull();
    expect(screen.queryByText("Ask for a place")).toBeNull();
  });

  it("labels the sticky action Get ticket for one ticket and Get tickets for several", () => {
    render(<EventDetail event={event} />);

    const add = screen.getByRole("button", { name: "One more General Admission ticket" });
    fireEvent.click(add);
    expect(screen.getByRole("button", { name: /Get ticket$/i })).toBeTruthy();

    fireEvent.click(add);
    expect(screen.getByRole("button", { name: /Get tickets/i })).toBeTruthy();
    expect(screen.queryByText("Proceed to checkout")).toBeNull();
  });
});
