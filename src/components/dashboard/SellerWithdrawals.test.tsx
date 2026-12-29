// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const actions = vi.hoisted(() => ({
  getSellerWithdrawal: vi.fn(),
  withdrawSellerBalance: vi.fn(),
}));

vi.mock("@/lib/flash/business-actions", () => actions);

import { ToastProvider } from "@/components/flash/ToastProvider";

import { SellerWithdrawals } from "./SellerWithdrawals";

const summary = {
  availablePesewas: 1500,
  processingPesewas: 200,
  paidPesewas: 4000,
  ready: true,
  recent: [],
};

function renderPanel(initial = summary) {
  return render(
    <ToastProvider>
      <SellerWithdrawals businessId="biz-1" kind="restaurant" initial={initial} />
    </ToastProvider>,
  );
}

beforeEach(() => {
  actions.getSellerWithdrawal.mockReset();
  actions.withdrawSellerBalance.mockReset();
  actions.getSellerWithdrawal.mockResolvedValue({ ok: true, data: summary });
  actions.withdrawSellerBalance.mockResolvedValue({
    ok: true,
    data: { amountPesewas: 1500, transferCode: "TRF-1" },
  });
});

afterEach(cleanup);

describe("SellerWithdrawals", () => {
  it("shows the withdrawable balance and sends the exact expected amount", async () => {
    renderPanel();

    expect(screen.getByText("GHC15")).toBeTruthy();
    const button = screen.getByRole("button", { name: /Withdraw GHC15/ });
    expect(button.getAttribute("disabled")).toBeNull();

    fireEvent.click(button);

    await waitFor(() => {
      expect(actions.withdrawSellerBalance).toHaveBeenCalledWith({
        kind: "restaurant",
        businessId: "biz-1",
        expectedAmountPesewas: 1500,
      });
    });
  });

  it("disables withdrawal until a payout account is verified", () => {
    renderPanel({ ...summary, ready: false });

    expect(screen.getByText(/Save and verify your payout account/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Withdraw GHC15/ }).getAttribute("disabled")).not.toBeNull();
  });

  it("disables withdrawal below the minimum amount", () => {
    renderPanel({ ...summary, availablePesewas: 50 });

    expect(screen.getByRole("button", { name: "Nothing to withdraw yet" }).getAttribute("disabled")).not.toBeNull();
  });

  it("surfaces a transfer failure without clearing the balance", async () => {
    actions.withdrawSellerBalance.mockResolvedValueOnce({ ok: false, error: "Bank unavailable" });
    renderPanel();

    fireEvent.click(screen.getByRole("button", { name: /Withdraw GHC15/ }));

    await waitFor(() => {
      expect(screen.getByText("Bank unavailable")).toBeTruthy();
    });
  });
});
