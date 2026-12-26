// @vitest-environment jsdom
import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { TimePicker } from "./TimePicker";

function Harness({ initial = "18:00" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return (
    <>
      <TimePicker label="Starts" value={value} onChange={setValue} />
      <output>{value}</output>
    </>
  );
}

afterEach(cleanup);

describe("TimePicker", () => {
  it("shows a 24-hour value as a 12-hour clock", () => {
    render(<Harness />);

    expect((screen.getByLabelText("Starts hour") as HTMLSelectElement).value).toBe("6");
    expect((screen.getByLabelText("Starts minute") as HTMLSelectElement).value).toBe("00");
    expect((screen.getByLabelText("Starts AM or PM") as HTMLSelectElement).value).toBe("PM");
  });

  it("emits a 24-hour HH:MM value as the three selects change", () => {
    render(<Harness />);

    fireEvent.change(screen.getByLabelText("Starts hour"), { target: { value: "7" } });
    expect(screen.getByText("19:00")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Starts minute"), { target: { value: "30" } });
    expect(screen.getByText("19:30")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Starts AM or PM"), { target: { value: "AM" } });
    expect(screen.getByText("07:30")).toBeTruthy();
  });

  it("handles midnight and noon correctly", () => {
    const first = render(<Harness initial="00:00" />);
    expect((screen.getByLabelText("Starts hour") as HTMLSelectElement).value).toBe("12");
    expect((screen.getByLabelText("Starts AM or PM") as HTMLSelectElement).value).toBe("AM");
    first.unmount();

    render(<Harness initial="12:00" />);
    expect((screen.getByLabelText("Starts hour") as HTMLSelectElement).value).toBe("12");
    expect((screen.getByLabelText("Starts AM or PM") as HTMLSelectElement).value).toBe("PM");
  });

  it("stays empty until an hour, minute and period are chosen", () => {
    render(<Harness initial="" />);
    expect(screen.queryByText(/^\d{2}:\d{2}$/)).toBeNull();

    fireEvent.change(screen.getByLabelText("Starts hour"), { target: { value: "8" } });
    fireEvent.change(screen.getByLabelText("Starts minute"), { target: { value: "15" } });
    expect(screen.queryByText(/^\d{2}:\d{2}$/)).toBeNull();

    fireEvent.change(screen.getByLabelText("Starts AM or PM"), { target: { value: "PM" } });
    expect(screen.getByText("20:15")).toBeTruthy();
  });

  it("follows an external value change while mounted", () => {
    const { rerender } = render(
      <TimePicker label="Starts" value="18:00" onChange={() => {}} />,
    );

    expect((screen.getByLabelText("Starts hour") as HTMLSelectElement).value).toBe("6");
    expect((screen.getByLabelText("Starts AM or PM") as HTMLSelectElement).value).toBe("PM");

    rerender(<TimePicker label="Starts" value="09:45" onChange={() => {}} />);

    expect((screen.getByLabelText("Starts hour") as HTMLSelectElement).value).toBe("9");
    expect((screen.getByLabelText("Starts minute") as HTMLSelectElement).value).toBe("45");
    expect((screen.getByLabelText("Starts AM or PM") as HTMLSelectElement).value).toBe("AM");

    rerender(<TimePicker label="Starts" value="" onChange={() => {}} />);

    expect((screen.getByLabelText("Starts hour") as HTMLSelectElement).value).toBe("");
    expect((screen.getByLabelText("Starts minute") as HTMLSelectElement).value).toBe("");
    expect((screen.getByLabelText("Starts AM or PM") as HTMLSelectElement).value).toBe("");
  });
});
