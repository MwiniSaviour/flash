// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DataTable, TableButton } from "./DataTable";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderDishes(onEdit = vi.fn()) {
  render(
    <DataTable
      title="Dishes"
      columns={[{ label: "Name" }]}
      rows={[
        {
          id: "dish-1",
          cells: ["Jollof"],
          search: "Jollof",
          actions: <TableButton onClick={onEdit}>Edit</TableButton>,
        },
      ]}
      empty="No dishes yet"
    />,
  );
  return onEdit;
}

function getMenu() {
  const menu = document.querySelector<HTMLElement>("[data-row-actions-menu]");
  expect(menu).not.toBeNull();
  return menu as HTMLElement;
}

function rect(partial: Partial<DOMRect>): DOMRect {
  return {
    x: 0,
    y: 0,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: 0,
    height: 0,
    toJSON: () => ({}),
    ...partial,
  };
}

describe("DataTable row actions", () => {
  it("runs a row menu action on click without closing the menu first", () => {
    const onEdit = renderDishes();

    fireEvent.click(screen.getByRole("button", { name: "Row actions" }));
    const edit = within(getMenu()).getByRole("button", { name: "Edit" });
    fireEvent.mouseDown(edit);
    fireEvent.click(edit);

    expect(onEdit).toHaveBeenCalledOnce();
  });

  it("renders the row menu in a fixed portal outside the table frame", () => {
    renderDishes();

    fireEvent.click(screen.getByRole("button", { name: "Row actions" }));
    const menu = getMenu();

    expect(menu.parentElement).toBe(document.body);
    expect(screen.getByRole("table").contains(menu)).toBe(false);
    expect(menu.classList.contains("fixed")).toBe(true);
  });

  it("closes the menu when the trigger is clicked again", () => {
    renderDishes();
    const trigger = screen.getByRole("button", { name: "Row actions" });

    fireEvent.click(trigger);
    expect(document.querySelector("[data-row-actions-menu]")).not.toBeNull();

    fireEvent.mouseDown(trigger);
    fireEvent.click(trigger);
    expect(document.querySelector("[data-row-actions-menu]")).toBeNull();
  });

  it("closes on Escape and returns focus to the trigger", () => {
    renderDishes();
    const trigger = screen.getByRole("button", { name: "Row actions" });

    fireEvent.click(trigger);
    fireEvent.keyDown(document, { key: "Escape" });

    expect(document.querySelector("[data-row-actions-menu]")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("flips above the trigger when there is not enough room below", () => {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
      this: HTMLElement,
    ) {
      if (this.getAttribute("aria-label") === "Row actions") {
        return rect({ top: 700, bottom: 732, left: 900, right: 932, width: 32, height: 32 });
      }
      if (this.hasAttribute("data-row-actions-menu")) {
        return rect({ width: 120, height: 80 });
      }
      return rect({});
    });

    renderDishes();
    fireEvent.click(screen.getByRole("button", { name: "Row actions" }));
    const menu = getMenu();

    expect(menu.style.top).toBe("614px");
    expect(menu.style.left).toBe("812px");
    expect(menu.style.visibility).toBe("visible");
  });
});
