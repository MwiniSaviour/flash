// @vitest-environment jsdom
import type { ReactNode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({
  applyForBusiness: vi.fn(),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={String(href)} {...rest}>
      {children}
    </a>
  ),
}));
vi.mock("@/lib/flash/business-actions", () => actions);
vi.mock("@/lib/flash/links", () => ({
  UNIFIED_DRIVER_APPLICATION_URL: "https://scalmart.test/apply",
}));

import { ToastProvider } from "@/components/flash/ToastProvider";

import { BusinessApplicationForm } from "./BusinessApplicationForm";

afterEach(cleanup);

beforeEach(() => {
  actions.applyForBusiness.mockReset();
  actions.applyForBusiness.mockResolvedValue({
    ok: true,
    data: { id: "biz-1", status: "pending" },
  });
});

function renderForm() {
  return render(
    <ToastProvider>
      <BusinessApplicationForm />
    </ToastProvider>,
  );
}

describe("BusinessApplicationForm", () => {
  it("asks for the city and sends it with the application", async () => {
    const { container } = renderForm();

    fireEvent.change(screen.getByLabelText(/The name of the business/), {
      target: { value: "Ama's Kitchen" },
    });
    fireEvent.change(screen.getByLabelText("Phone"), {
      target: { value: "024 000 0000" },
    });
    fireEvent.change(screen.getByLabelText("Where you are"), {
      target: { value: "Osu" },
    });
    fireEvent.change(screen.getByLabelText("City"), {
      target: { value: "Accra" },
    });
    fireEvent.change(screen.getByLabelText(/What do you do/), {
      target: { value: "Home cooking" },
    });

    const checkboxes = screen.getAllByRole("checkbox");
    fireEvent.click(checkboxes[0]);
    fireEvent.click(checkboxes[1]);
    fireEvent.click(screen.getByRole("button", { name: /Send the application/ }));

    await waitFor(() => {
      expect(actions.applyForBusiness).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Ama's Kitchen",
          phone: "024 000 0000",
          neighbourhood: "Osu",
          city: "Accra",
          about: "Home cooking",
          acceptedTerms: true,
          declaration: true,
        }),
      );
    });
    expect(container.textContent).not.toContain("lawfully in Wa");
  });
});
