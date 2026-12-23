// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({
  getSettlementBanks: vi.fn(),
  saveSettlementDetails: vi.fn(),
}));

vi.mock("@/lib/flash/business-actions", () => actions);

import { ToastProvider } from "@/components/flash/ToastProvider";

import { SettlementForm } from "./SettlementForm";

const configured = {
  configured: true,
  verified: true,
  type: "mobile_money" as const,
  bankCode: "MTN",
  accountLast4: "4567",
};

function renderForm(
  props: Partial<React.ComponentProps<typeof SettlementForm>> = {},
) {
  return render(
    <ToastProvider>
      <SettlementForm
        businessId="biz-1"
        kind="restaurant"
        settlement={configured}
        {...props}
      />
    </ToastProvider>,
  );
}

beforeEach(() => {
  actions.getSettlementBanks.mockReset();
  actions.saveSettlementDetails.mockReset();
  actions.getSettlementBanks.mockResolvedValue({
    momo: [{ code: "MTN", name: "MTN Mobile Money" }],
    banks: [{ code: "GCB", name: "GCB Bank" }],
  });
});

afterEach(cleanup);

describe("SettlementForm", () => {
  it("shows a masked verified summary without exposing a full account", async () => {
    renderForm();

    expect(screen.getByText("Payout account saved")).toBeTruthy();
    expect(screen.getByText("Verified")).toBeTruthy();
    expect(screen.getByText("•••• 4567")).toBeTruthy();
    expect(await screen.findByText("MTN Mobile Money")).toBeTruthy();
    expect(screen.queryByLabelText("Account number")).toBeNull();
    expect(screen.queryByText(/0241234567/)).toBeNull();
  });

  it("falls back to the stored provider code when the provider lookup fails", async () => {
    actions.getSettlementBanks.mockRejectedValueOnce(new Error("provider list down"));

    renderForm();

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain(
        "We could not load the payment providers.",
      );
    });
    expect(screen.getByText("MTN")).toBeTruthy();
    expect(screen.getByText("•••• 4567")).toBeTruthy();
  });

  it("opens an empty change form with type and provider preselected, then preserves input on error", async () => {
    actions.saveSettlementDetails.mockResolvedValueOnce({
      ok: false,
      error: "Account name does not match.",
    });
    renderForm();

    fireEvent.click(screen.getByRole("button", { name: "Change payout details" }));

    const momo = screen.getByRole("button", { name: "Mobile Money" });
    const provider = screen.getByLabelText("Provider") as HTMLSelectElement;
    const account = screen.getByLabelText("Account number") as HTMLInputElement;
    const name = screen.getByLabelText("Name on the account") as HTMLInputElement;
    const save = screen.getByRole("button", { name: "Save payment details" }) as HTMLButtonElement;

    expect(momo.getAttribute("aria-pressed")).toBe("true");
    expect(provider.value).toBe("MTN");
    expect(account.value).toBe("");
    expect(name.value).toBe("");
    expect(save.disabled).toBe(true);

    fireEvent.change(account, { target: { value: "02412345" } });
    fireEvent.change(name, { target: { value: "Ama Mensah" } });
    expect(save.disabled).toBe(true);

    fireEvent.change(account, { target: { value: "0241234567" } });
    expect(save.disabled).toBe(false);
    fireEvent.click(save);

    await waitFor(() => {
      expect(screen.getByRole("alert").textContent).toContain("Account name does not match.");
    });
    expect(account.value).toBe("0241234567");
    expect(name.value).toBe("Ama Mensah");
    expect(actions.saveSettlementDetails).toHaveBeenCalledWith({
      kind: "restaurant",
      businessId: "biz-1",
      bankCode: "MTN",
      accountNumber: "0241234567",
      type: "mobile_money",
      accountName: "Ama Mensah",
    });
  });

  it("moves to the new masked summary after saving and clears sensitive fields on reopen", async () => {
    actions.saveSettlementDetails.mockResolvedValueOnce({
      ok: true,
      data: {
        settlement: {
          configured: true,
          verified: true,
          type: "nuban",
          bankCode: "GCB",
          accountLast4: "9876",
        },
      },
    });
    renderForm({ kind: "events" });

    fireEvent.click(screen.getByRole("button", { name: "Change payout details" }));
    fireEvent.click(screen.getByRole("button", { name: "Bank account" }));
    await screen.findByRole("option", { name: "GCB Bank" });
    fireEvent.change(screen.getByLabelText("Provider"), { target: { value: "GCB" } });
    fireEvent.change(screen.getByLabelText("Account number"), {
      target: { value: "1234567890" },
    });
    fireEvent.change(screen.getByLabelText("Name on the account"), {
      target: { value: "Ama Events" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save payment details" }));

    expect(await screen.findByText("•••• 9876")).toBeTruthy();
    expect(await screen.findByText("GCB Bank")).toBeTruthy();
    expect(screen.getByText("Bank account")).toBeTruthy();
    expect(screen.queryByLabelText("Account number")).toBeNull();
    expect(actions.saveSettlementDetails).toHaveBeenCalledWith({
      kind: "events",
      businessId: "biz-1",
      bankCode: "GCB",
      accountNumber: "1234567890",
      type: "nuban",
      accountName: "Ama Events",
    });

    fireEvent.click(screen.getByRole("button", { name: "Change payout details" }));
    expect((screen.getByLabelText("Account number") as HTMLInputElement).value).toBe("");
    expect((screen.getByLabelText("Name on the account") as HTMLInputElement).value).toBe("");
    expect((screen.getByLabelText("Provider") as HTMLSelectElement).value).toBe("GCB");
    expect(
      screen.getByRole("button", { name: "Bank account" }).getAttribute("aria-pressed"),
    ).toBe("true");
  });
});
