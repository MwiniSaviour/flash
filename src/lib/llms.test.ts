import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  getEnv: () => ({ siteUrl: "https://scaldive.test" }),
}));

import { llmsFullText, llmsText } from "./llms";

describe("LLM discovery text", () => {
  it("adds /blog to key pages and keeps existing key links", () => {
    const text = llmsText();

    expect(text).toContain(
      "- [Blog and site index](https://scaldive.test/blog)",
    );
    expect(text).toContain(
      "- [Event tickets in Wa](https://scaldive.test/event-tickets-wa)",
    );
    expect(text).toContain("- [Help and FAQ](https://scaldive.test/faq)");
  });

  it("adds /blog to the full reference's account, support and legal area", () => {
    const text = llmsFullText();

    expect(text).toContain("- Blog and site index: https://scaldive.test/blog");
    expect(text).toContain("- Terms of Use: https://scaldive.test/terms");
    expect(text).toContain("- Privacy Policy: https://scaldive.test/privacy");
  });

  it("describes the real city-based coverage instead of claiming Accra is not served", () => {
    const text = llmsText();
    const full = llmsFullText();

    expect(text).not.toContain("Accra is not served yet");
    expect(text).toContain("city");
    expect(full).not.toContain("only market ScalDive is launching");
    expect(full).toContain("city");
  });
});
