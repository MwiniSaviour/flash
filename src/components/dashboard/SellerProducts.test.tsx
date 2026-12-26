// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/flash/ToastProvider";
import type { Event } from "@/lib/flash/types";
import { SELLER_IMAGE_PLACEHOLDER_SRC } from "@/lib/media/seller-images";

const navigation = vi.hoisted(() => ({
  refresh: vi.fn(),
}));

const actions = vi.hoisted(() => ({
  saveProduct: vi.fn(),
  publishEvent: vi.fn(),
  updateEvent: vi.fn(),
  closeEvent: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => navigation,
}));
vi.mock("@/lib/env", () => ({
  getEnv: () => ({
    cloudinaryCloudName: "flash-test",
    cloudinaryFolder: "flash",
  }),
}));
vi.mock("@/lib/flash/product-actions", () => ({
  saveProduct: actions.saveProduct,
}));
vi.mock("@/lib/flash/business-actions", () => ({
  publishEvent: actions.publishEvent,
  updateEvent: actions.updateEvent,
  closeEvent: actions.closeEvent,
}));
vi.mock("@/lib/media/actions", () => ({ uploadImageAction: vi.fn() }));
vi.mock("@/components/flash/PhotoUpload", () => ({
  PhotoUpload: ({
    kind,
    onChange,
  }: {
    kind: string;
    onChange: (url: string) => void;
  }) => (
    <button
      type="button"
      data-testid="photo-upload"
      data-kind={kind}
      onClick={() =>
        onChange(
          "https://res.cloudinary.com/flash-test/image/upload/flash/user-1/poster/poster.webp",
        )
      }
    >
      Upload photo
    </button>
  ),
}));

import { SellerProducts } from "./SellerProducts";

const POSTER =
  "https://res.cloudinary.com/flash-test/image/upload/flash/user-1/poster/poster.webp";

afterEach(cleanup);

beforeEach(() => {
  navigation.refresh.mockReset();
  actions.saveProduct.mockReset();
  actions.publishEvent.mockReset();
  actions.updateEvent.mockReset();
  actions.closeEvent.mockReset();
});

const legacyEvent: Event = {
  id: "evt-1",
  slug: "legacy-night",
  title: "Legacy Night",
  subtitle: "",
  description: "",
  venue: "Wa",
  neighbourhood: "Wa",
  city: "Wa",
  distanceKm: 0,
  date: "2026-12-31",
  startTime: "19:00",
  endTime: "22:00",
  image: {
    src: SELLER_IMAGE_PLACEHOLDER_SRC,
    alt: "No event poster uploaded yet",
  },
  categories: [],
  featured: false,
  trending: true,
  live: true,
  priceFrom: 10,
  businessId: "biz-1",
  tiers: [],
  going: 0,
  capacity: 100,
};

describe("SellerProducts", () => {
  it("offers only the product kinds the account owns", () => {
    const { rerender } = render(
      <SellerProducts
        userId="user-1"
        events={[]}
        restaurants={[]}
        kinds={["restaurant"]}
      />,
    );

    expect(screen.queryByRole("button", { name: "Events" })).toBeNull();
    expect(screen.getByRole("button", { name: "Kitchens" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add kitchen" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Your kitchens" })).toBeTruthy();

    rerender(
      <SellerProducts
        userId="user-1"
        events={[]}
        restaurants={[]}
        kinds={["events"]}
      />,
    );

    expect(screen.getByRole("button", { name: "Events" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add event" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Kitchens" })).toBeNull();
    expect(screen.getByRole("heading", { name: "Your events" })).toBeTruthy();
  });

  it("closes a legacy event through the events action and surfaces failures", async () => {
    actions.closeEvent.mockResolvedValueOnce({
      ok: false,
      error: "That product no longer exists.",
    });

    render(
      <SellerProducts
        userId="user-1"
        events={[legacyEvent]}
        restaurants={[]}
        kinds={["events"]}
      />,
    );

    fireEvent.click(screen.getAllByRole("button", { name: "Unlist" })[0]);

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain(
        "That product no longer exists.",
      );
    });
    expect(actions.closeEvent).toHaveBeenCalledWith({
      businessId: "biz-1",
      eventId: "evt-1",
    });
    expect(actions.saveProduct).not.toHaveBeenCalled();

    actions.closeEvent.mockResolvedValueOnce({ ok: true, data: { id: "evt-1" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Unlist" })[0]);

    await waitFor(() => expect(navigation.refresh).toHaveBeenCalledOnce());
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("does not offer Unlist for an event that is already closed", () => {
    render(
      <SellerProducts
        userId="user-1"
        events={[{ ...legacyEvent, closedAt: "2026-12-20T10:00:00.000Z" }]}
        restaurants={[]}
        kinds={["events"]}
      />,
    );

    expect(screen.queryByRole("button", { name: "Unlist" })).toBeNull();
    expect(screen.getAllByText("Closed").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Edit" })).toBeTruthy();
  });

  it("posts a new event through the events action with ticket types", async () => {
    actions.publishEvent.mockResolvedValueOnce({
      ok: true,
      data: { id: "evt-new", slug: "new-night" },
    });

    render(
      <ToastProvider>
        <SellerProducts
          userId="user-1"
          events={[]}
          restaurants={[]}
          kinds={["events"]}
          eventsBusinessId="biz-1"
        />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Add event" }));

    expect(screen.queryByLabelText(/Price from/)).toBeNull();
    expect(screen.queryByLabelText("Capacity")).toBeNull();
    expect(screen.getByLabelText("This is a free event")).toBeTruthy();
    expect(screen.getByLabelText("Price for General Admission")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Event name"), { target: { value: "New Night" } });
    fireEvent.change(screen.getByLabelText("Venue"), { target: { value: "Main Hall" } });
    fireEvent.change(screen.getByLabelText("City"), { target: { value: "Wa" } });
    fireEvent.change(screen.getByLabelText("Date"), { target: { value: "2026-12-31" } });
    fireEvent.change(screen.getByLabelText("Starts hour"), { target: { value: "7" } });
    fireEvent.change(screen.getByLabelText("Starts minute"), { target: { value: "30" } });
    fireEvent.change(screen.getByLabelText("Starts AM or PM"), { target: { value: "PM" } });
    fireEvent.change(screen.getByLabelText("Ends hour"), { target: { value: "10" } });
    fireEvent.change(screen.getByLabelText("Ends minute"), { target: { value: "00" } });
    fireEvent.change(screen.getByLabelText("Ends AM or PM"), { target: { value: "PM" } });
    fireEvent.click(screen.getByRole("button", { name: "Music" }));
    fireEvent.click(screen.getByTestId("photo-upload"));
    fireEvent.change(screen.getByLabelText("Price for General Admission"), {
      target: { value: "25" },
    });
    fireEvent.change(screen.getByLabelText("Tickets available for General Admission"), {
      target: { value: "100" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(actions.publishEvent).toHaveBeenCalledOnce());
    expect(actions.publishEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        businessId: "biz-1",
        title: "New Night",
        venue: "Main Hall",
        city: "Wa",
        date: "2026-12-31",
        startTime: "19:30",
        endTime: "22:00",
        categories: ["Music"],
        tiers: [
          {
            type: "General Admission",
            name: "General Admission",
            price: 25,
            available: 100,
          },
        ],
        imageSrc: POSTER,
      }),
    );
    expect(actions.saveProduct).not.toHaveBeenCalled();
  });

  it("saves event detail edits through the validated events action", async () => {
    actions.updateEvent.mockResolvedValueOnce({ ok: true, data: { id: "evt-1" } });

    render(
      <ToastProvider>
        <SellerProducts
          userId="user-1"
          events={[legacyEvent]}
          restaurants={[]}
          kinds={["events"]}
        />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText("City"), { target: { value: "Accra" } });
    fireEvent.click(screen.getByTestId("photo-upload"));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => expect(actions.updateEvent).toHaveBeenCalledOnce());
    expect(actions.updateEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        businessId: "biz-1",
        eventId: "evt-1",
        title: "Legacy Night",
        city: "Accra",
        imageSrc: POSTER,
      }),
    );
    expect(actions.saveProduct).not.toHaveBeenCalled();
  });

  it("uploads a kitchen cover in the cover folder", () => {
    render(
      <ToastProvider>
        <SellerProducts
          userId="user-1"
          events={[]}
          restaurants={[]}
          kinds={["restaurant"]}
        />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Add kitchen" }));

    expect(screen.getByTestId("photo-upload").getAttribute("data-kind")).toBe("cover");
  });

  it("starts edit forms blank for another account's uploaded poster", () => {
    const foreignPoster =
      "https://res.cloudinary.com/flash-test/image/upload/v123/flash/user-2/poster/poster.webp";

    render(
      <ToastProvider>
        <SellerProducts
          userId="user-1"
          events={[{ ...legacyEvent, image: { src: foreignPoster, alt: "Event poster" } }]}
          restaurants={[]}
          kinds={["events"]}
        />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));

    expect(screen.getByText("Upload a photo to save this product.")).toBeTruthy();
    const save = screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
  });

  it("asks for a city when adding an event instead of defaulting to Wa", () => {
    render(
      <ToastProvider>
        <SellerProducts
          userId="user-1"
          events={[]}
          restaurants={[]}
          kinds={["events"]}
        />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Add event" }));

    const city = screen.getByLabelText("City") as HTMLInputElement;
    expect(city.value).toBe("");
  });

  it("asks for a city when adding a kitchen", () => {
    render(
      <ToastProvider>
        <SellerProducts
          userId="user-1"
          events={[]}
          restaurants={[]}
          kinds={["restaurant"]}
        />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Add kitchen" }));

    expect(screen.getByLabelText("City")).toBeTruthy();
  });
});
