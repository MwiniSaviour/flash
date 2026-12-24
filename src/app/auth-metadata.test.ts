import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  getEnv: () => ({ siteUrl: "https://scaldive.test" }),
  hasClerkEnv: () => false,
}));

import { metadata as signInMetadata } from "./sign-in/page";
import { metadata as signUpMetadata } from "./sign-up/page";

describe("auth page metadata", () => {
  it.each([
    ["sign-in", signInMetadata, "/sign-in"],
    ["sign-up", signUpMetadata, "/sign-up"],
  ])("%s stays noindex with its own canonical instead of inheriting root", (_name, metadata, path) => {
    expect(metadata.robots).toMatchObject({ index: false, follow: false });
    expect(metadata.alternates).toEqual({ canonical: path });
  });
});
