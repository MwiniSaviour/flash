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
  unlistEvent: vi.fn(),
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
vi.mock("@/lib/flash/product-actions", () => actions);
vi.mock("@/lib/media/actions", () => ({ uploadImageAction: vi.fn() }));
vi.mock("@/components/flash/PhotoUpload", () => ({
  PhotoUpload: ({ kind }: { kind: string }) => (
    <div data-testid="photo-upload" data-kind={kind} />
  ),
}));

import { SellerProducts } from "./SellerProducts";

afterEach(cleanup);

beforeEach(() => {
  navigation.refresh.mockReset();
  actions.saveProduct.mockReset();
  actions.unlistEvent.mockReset();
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

  it("unlists a legacy event without editing its poster and surfaces failures", async () => {
    actions.unlistEvent.mockResolvedValueOnce({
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
    expect(actions.unlistEvent).toHaveBeenCalledWith({ eventId: "evt-1" });
    expect(actions.saveProduct).not.toHaveBeenCalled();

    actions.unlistEvent.mockResolvedValueOnce({ ok: true, id: "evt-1" });
    fireEvent.click(screen.getAllByRole("button", { name: "Unlist" })[0]);

    await waitFor(() => expect(navigation.refresh).toHaveBeenCalledOnce());
    expect(screen.queryByRole("alert")).toBeNull();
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
