// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import {
  TicketTypesEditor,
  createTicketTypesValue,
  type TicketTypesValue,
} from "./TicketTypesEditor";

function Harness() {
  const [value, setValue] = useState<TicketTypesValue>(createTicketTypesValue);
  return <TicketTypesEditor label="Ticket types" value={value} onChange={setValue} />;
}

afterEach(cleanup);

describe("TicketTypesEditor", () => {
  it("starts with General Admission and adds another selectable ticket type", () => {
    render(<Harness />);

    const first = screen.getByLabelText("Ticket type 1") as HTMLSelectElement;
    expect(first.value).toBe("General Admission");

    fireEvent.click(screen.getByRole("button", { name: "Add ticket type" }));

    const second = screen.getByLabelText("Ticket type 2") as HTMLSelectElement;
    expect(second.value).toBe("VIP / Premium");
    expect(screen.getByLabelText("Price for VIP / Premium")).toBeTruthy();
    expect(screen.getByLabelText("Tickets available for VIP / Premium")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Remove VIP / Premium" }));
    expect(screen.queryByLabelText("Ticket type 2")).toBeNull();
  });

  it("lets a single type be free without making the whole event free", () => {
    render(<Harness />);

    fireEvent.change(screen.getByLabelText("Ticket type 1"), {
      target: { value: "Free entry" },
    });

    expect(screen.queryByLabelText("Price for Free entry")).toBeNull();
    expect(screen.getByText("Free")).toBeTruthy();
    expect(screen.getByLabelText("Tickets available for Free entry")).toBeTruthy();
  });

  it("makes every ticket type free when the whole event is free", () => {
    render(<Harness />);

    fireEvent.click(screen.getByRole("button", { name: "Add ticket type" }));
    fireEvent.click(screen.getByLabelText("This is a free event"));

    expect(screen.queryByLabelText("Price for General Admission")).toBeNull();
    expect(screen.queryByLabelText("Price for VIP / Premium")).toBeNull();
    expect(screen.getAllByText("Free")).toHaveLength(2);
  });

  it("prevents the same ticket type from being added twice", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: "Add ticket type" }));

    const options = screen.getAllByRole("option", { name: "General admission" });
    expect((options[1] as HTMLOptionElement).disabled).toBe(true);
  });
});
