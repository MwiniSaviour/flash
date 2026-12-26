// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { DataTable, TableButton } from "./DataTable";

afterEach(cleanup);

describe("DataTable row actions", () => {
  it("runs a row menu action on click without closing the menu first", () => {
    const onEdit = vi.fn();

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

    fireEvent.click(screen.getByRole("button", { name: "Row actions" }));
    const edit = screen.getAllByRole("button", { name: "Edit" })[0];
    fireEvent.mouseDown(edit);
    fireEvent.click(edit);

    expect(onEdit).toHaveBeenCalledOnce();
  });
});
