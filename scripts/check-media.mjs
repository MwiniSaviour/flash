/**
 * Checks the media rules without contacting Cloudinary.
 *
 *   npm run media:check
 *
 * The upload boundary is the risky part: wrong bytes, oversized files or an
 * asset from somebody else's folder must never reach storage or a database
 * write. This script proves those rules and the delivery URLs.
 */

import assert from "node:assert/strict";
import { existsSync } from "node:fs";

process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = "flash-test";
process.env.CLOUDINARY_FOLDER = "flash";

const { sniffImageFormat, validateImageUpload } = await import(
  "../src/lib/media/validate.ts"
);
const { INCOMING_FORMAT, INCOMING_TRANSFORM, INCOMING_TRANSFORM_STRING } = await import(
  "../src/lib/media/transform.ts"
);
const { deliverySrcSet, deliveryUrl, isOwnedCloudinaryUrl, publicIdFromUrl } =
  await import("../src/lib/media/url.ts");
const seller = await import("../src/lib/media/seller-images.ts");

// The stored master is capped, quality-optimized and converted to WebP by the
// upload format option; fetch_format inside an incoming transform is ignored.
assert.equal(INCOMING_FORMAT, "webp");
assert.equal(INCOMING_TRANSFORM_STRING, "c_limit,w_2400,h_2400,q_auto:good");
assert.deepEqual(INCOMING_TRANSFORM, {
  crop: "limit",
  width: 2400,
  height: 2400,
  quality: "auto:good",
});
assert.equal("fetch_format" in INCOMING_TRANSFORM, false);

// A local catalogue photo resolves to its pre-generated WebP variant set.
assert.equal(
  deliveryUrl("/assets/images/dish-fried-rice.jpg"),
  "/assets/images/dish-fried-rice-800.webp",
);
assert.equal(
  deliveryUrl("/assets/images/dish-fried-rice.jpg", 480),
  "/assets/images/dish-fried-rice-480.webp",
);
assert.equal(
  deliveryUrl("/assets/images/dish-fried-rice.jpg", 1600),
  "/assets/images/dish-fried-rice-1200.webp",
);
assert.match(
  deliverySrcSet("/assets/images/dish-fried-rice.jpg"),
  /dish-fried-rice-480\.webp 480w.*dish-fried-rice-800\.webp 800w.*dish-fried-rice-1200\.webp 1200w/,
);
assert.equal(
  deliveryUrl("/assets/images/seller-placeholder.svg", 800),
  "/assets/images/seller-placeholder.svg",
);
assert.equal(deliverySrcSet("/assets/images/seller-placeholder.svg"), "");

// The Ghana ride-class photos ship the same variant buckets as the catalogue.
assert.equal(
  ["ride-keke", "ride-taxi", "ride-minibus", "ride-bus"].every((name) =>
    [480, 800, 1200].every((width) =>
      existsSync(`public/assets/images/${name}-${width}.webp`),
    ),
  ),
  true,
);

// Magic bytes, not the declared MIME type, decide what a file is.
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46]);
assert.equal(sniffImageFormat(jpeg)?.name, "jpg");
assert.equal(sniffImageFormat(Buffer.from("<svg onload=alert(1)>")), null);
assert.equal(validateImageUpload(jpeg, "image/jpeg").ok, true);
assert.equal(validateImageUpload(jpeg, "application/x-php").ok, false);
assert.equal(validateImageUpload(Buffer.alloc(8 * 1024 * 1024 + 1), "image/jpeg").ok, false);
assert.equal(validateImageUpload(Buffer.alloc(0), "image/jpeg").ok, false);

// An uploaded asset: delivery adds f_auto/q_auto and responsive widths.
const stored = "https://res.cloudinary.com/flash-test/image/upload/v123/flash/user_1/cover/abc.webp";
assert.equal(publicIdFromUrl(stored), "flash/user_1/cover/abc");
assert.equal(
  deliveryUrl(stored, 800),
  "https://res.cloudinary.com/flash-test/image/upload/f_auto,q_auto,w_800/v123/flash/user_1/cover/abc.webp",
);
assert.match(deliverySrcSet(stored), /480w.*800w.*1200w/);
assert.equal(isOwnedCloudinaryUrl(stored, "user_1"), true);
assert.equal(isOwnedCloudinaryUrl(stored, "user_2"), false);
assert.equal(isOwnedCloudinaryUrl("https://elsewhere.test/x.png", "user_1"), false);

// Seller photos display only from this project; writes belong to one seller and kind.
const stock = "/assets/images/dish-fried-rice.jpg";
const otherFolder =
  "https://res.cloudinary.com/flash-test/image/upload/v123/another-folder/user_1/dish/abc.webp";
const promo =
  "https://res.cloudinary.com/flash-test/image/upload/v123/flash/user_1/promo/abc.webp";
assert.equal(seller.isProjectSellerUpload(stored), true);
assert.equal(seller.isProjectSellerUpload(stock), false);
assert.equal(seller.isProjectSellerUpload(otherFolder), false);
assert.deepEqual(seller.sellerDisplayImage(stock, "Fake stock", "dish"), {
  src: seller.SELLER_IMAGE_PLACEHOLDER_SRC,
  alt: "No dish photo uploaded yet",
});
assert.deepEqual(seller.sellerDisplayImage(stored, "Jollof", "dish"), {
  src: stored,
  alt: "Jollof",
});
assert.equal(seller.sellerDisplayImage(stored, "", "dish").alt, "Dish photo");
assert.equal(seller.isOwnedSellerImage(stored, "user_1"), true);
assert.equal(seller.isOwnedSellerImage(stored, "user_2"), false);
assert.equal(seller.isOwnedSellerImage(promo, "user_1"), false);
assert.deepEqual(seller.requireOwnedSellerImage(stock, "user_1"), {
  ok: false,
  error: seller.SELLER_IMAGE_REQUIRED_ERROR,
});
const foreignStored =
  "https://res.cloudinary.com/flash-test/image/upload/v123/flash/user_2/dish/abc.webp";
assert.equal(seller.sellerFormImage(stock, "user_1"), "");
assert.equal(seller.sellerFormImage(stored, "user_1"), stored);
assert.equal(seller.sellerFormImage(stored, "user_2"), "");
assert.equal(seller.sellerFormImage(foreignStored, "user_1"), "");

console.log("media checks: 37 passed");
