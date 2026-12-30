// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const navigation = vi.hoisted(() => ({
  refresh: vi.fn(),
}));

const actions = vi.hoisted(() => ({
  updateCover: vi.fn(),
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
vi.mock("@/lib/flash/actions", () => ({
  updateCover: actions.updateCover,
}));
vi.mock("@/components/flash/PhotoUpload", () => ({
  PhotoUpload: ({ onChange }: { onChange: (url: string) => void }) => (
    <button
      type="button"
      onClick={() =>
        onChange(
          "https://res.cloudinary.com/flash-test/image/upload/flash/user-1/cover/fresh.webp",
        )
      }
    >
      Choose a new cover
    </button>
  ),
}));

import { ToastProvider } from "@/components/flash/ToastProvider";
import type { Restaurant } from "@/lib/flash/types";

import { CoverPicker } from "./CoverPicker";

const SHARED =
  "https://res.cloudinary.com/flash-test/image/upload/flash/products/t1odx4ljlmz5kzpve4cx.webp";
const FRESH =
  "https://res.cloudinary.com/flash-test/image/upload/flash/user-1/cover/fresh.webp";

const kitchen: Restaurant = {
  id: "rst-1",
  slug: "ama-kitchen",
  name: "Ama's Kitchen",
  tagline: "Fresh plates, cooked to order",
  cuisine: "Ghanaian",
  neighbourhood: "Osu",
  city: "Accra",
  rating: 4.8,
  ratingCount: 120,
  deliveryFee: 15,
  etaMinutes: 25,
  distanceKm: 1.4,
  image: { src: SHARED, alt: "Jollof rice" },
  menu: [],
};

beforeEach(() => {
  navigation.refresh.mockReset();
  actions.updateCover.mockReset();
});

afterEach(cleanup);

describe("CoverPicker", () => {
  it("refreshes the storefront after saving a new cover", async () => {
    actions.updateCover.mockResolvedValue({ ok: true, data: { imageSrc: FRESH } });

    render(
      <ToastProvider>
        <CoverPicker userId="user-1" businessId="biz-1" kitchen={kitchen} canUpload />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Choose a new cover" }));
    fireEvent.click(screen.getByRole("button", { name: "Save cover" }));

    await waitFor(() =>
      expect(actions.updateCover).toHaveBeenCalledWith({
        restaurantId: "rst-1",
        imageSrc: FRESH,
      }),
    );
    await waitFor(() => expect(navigation.refresh).toHaveBeenCalledOnce());
  });
});
