// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { Sheet } from "./Sheet";

afterEach(cleanup);

describe("Sheet", () => {
  it("portals the dialog to the body so a blurred header cannot contain it", () => {
    const { container } = render(
      <div style={{ backdropFilter: "blur(8px)" }}>
        <Sheet title="Console menu" onClose={() => {}}>
          <p>Payments</p>
        </Sheet>
      </div>,
    );

    const dialog = screen.getByRole("dialog", { name: "Console menu" });
    expect(container.contains(dialog)).toBe(false);
    expect(dialog.parentElement).toBe(document.body);
  });
});
