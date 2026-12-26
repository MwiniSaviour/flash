/**
 * The incoming Cloudinary transformation, shared by the server action and the
 * one-time migration script. This module holds no secrets and has no runtime
 * dependency, so Node scripts can import the exact same constants the app uses.
 *
 * Cloudinary serializes this as c_limit,w_2400,h_2400,q_auto:good. The webp
 * master is requested separately through the upload `format` option: putting
 * `fetch_format` (f_webp) inside an incoming transformation is ignored for the
 * stored format and is delivery-only, just like `f_auto`.
 */

export const INCOMING_TRANSFORM = Object.freeze({
  crop: "limit",
  width: 2400,
  height: 2400,
  quality: "auto:good",
} as const);

/** The format the stored master is converted to before it is saved. */
export const INCOMING_FORMAT = "webp" as const;

/** The canonical serialized form, used for assertions and documentation. */
export const INCOMING_TRANSFORM_STRING = "c_limit,w_2400,h_2400,q_auto:good";
