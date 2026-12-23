import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  getEnv: () => ({
    cloudinaryCloudName: "flash-test",
    cloudinaryFolder: "flash",
  }),
}));

import {
  SELLER_IMAGE_PLACEHOLDER_SRC,
  isOwnedSellerImage,
  requireOwnedSellerImage,
  sellerDisplayImage,
  sellerFormImage,
} from "./seller-images";
import { deliveryUrl } from "./url";

const owned = "https://res.cloudinary.com/flash-test/image/upload/v123/flash/user-1/dish/dish.webp";

describe("seller display image policy", () => {
  it.each([
    ["stock catalogue photo", "/assets/images/dish-fried-rice.jpg"],
    ["empty value", ""],
    ["the placeholder itself", SELLER_IMAGE_PLACEHOLDER_SRC],
    ["an external image", "https://images.example.com/dish.jpg"],
    ["another Cloudinary folder", "https://res.cloudinary.com/flash-test/image/upload/another-folder/user-2/cover/x.webp"],
    ["another Cloudinary cloud", "https://res.cloudinary.com/other-cloud/image/upload/flash/user-1/cover/x.webp"],
    ["an arbitrary path", "/uploads/dish.jpg"],
  ])("hides a %s behind the neutral placeholder", (_label, src) => {
    const image = sellerDisplayImage(src, "Old photo", "dish");

    expect(image.src).toBe(SELLER_IMAGE_PLACEHOLDER_SRC);
    expect(image.alt).toMatch(/dish/i);
  });

  it("keeps an owned upload and its alt text unchanged", () => {
    expect(sellerDisplayImage(owned, "Jollof with grilled chicken", "dish")).toEqual({
      src: owned,
      alt: "Jollof with grilled chicken",
    });
  });

  it("keeps the placeholder path intact through delivery URL helpers", () => {
    expect(deliveryUrl(SELLER_IMAGE_PLACEHOLDER_SRC, 800)).toBe(SELLER_IMAGE_PLACEHOLDER_SRC);
  });

  it("treats only the signed-in seller's product uploads as valid form values", () => {
    const promo = "https://res.cloudinary.com/flash-test/image/upload/v123/flash/user-1/promo/flyer.webp";
    const foreign =
      "https://res.cloudinary.com/flash-test/image/upload/v123/flash/user-2/dish/dish.webp";

    expect(sellerFormImage(owned, "user-1")).toBe(owned);
    expect(sellerFormImage(owned, "user-2")).toBe("");
    expect(sellerFormImage(foreign, "user-1")).toBe("");
    expect(sellerFormImage("/assets/images/dish-fried-rice.jpg", "user-1")).toBe("");
    expect(sellerFormImage(SELLER_IMAGE_PLACEHOLDER_SRC, "user-1")).toBe("");
    expect(sellerFormImage(promo, "user-1")).toBe("");
    expect(sellerFormImage(owned, "")).toBe("");
  });
});

describe("seller write image policy", () => {
  it("accepts an upload inside the signed-in seller's folder", () => {
    expect(isOwnedSellerImage(owned, "user-1")).toBe(true);
    expect(requireOwnedSellerImage(owned, "user-1")).toEqual({ ok: true, src: owned });
  });

  it.each([
    ["missing", ""],
    ["stock", "/assets/images/dish-fried-rice.jpg"],
    ["placeholder", SELLER_IMAGE_PLACEHOLDER_SRC],
    ["foreign upload", "https://res.cloudinary.com/flash-test/image/upload/flash/user-2/dish/x.webp"],
    ["promo folder", "https://res.cloudinary.com/flash-test/image/upload/flash/user-1/promo/x.webp"],
    ["arbitrary URL", "https://images.example.com/dish.jpg"],
  ])("rejects a %s image with a clear error", (_label, src) => {
    expect(isOwnedSellerImage(src, "user-1")).toBe(false);
    const result = requireOwnedSellerImage(src, "user-1");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/upload a photo/i);
  });
});
