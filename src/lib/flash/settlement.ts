import type { BusinessRow } from "./rows";
import type { SettlementSummary, SettlementType } from "./types";

export const UNCONFIGURED_SETTLEMENT: SettlementSummary = Object.freeze({
  configured: false,
  verified: false,
  type: null,
  bankCode: "",
  accountLast4: "",
});

type SettlementRow = Pick<
  BusinessRow,
  | "settlement_bank"
  | "settlement_account"
  | "settlement_type"
  | "transfer_recipient_code"
  | "settlement_verified"
>;

function settlementType(value: unknown): SettlementType | null {
  return value === "mobile_money" || value === "nuban" ? value : null;
}

/**
 * The only settlement fields safe to send to a console screen.
 *
 * A legacy row can hold a full account number in the masked column. Only an
 * exact four-digit value is ever returned, and the recipient code and account
 * name stay on the server.
 */
export function settlementSummaryFromRow(row: Partial<SettlementRow>): SettlementSummary {
  const bankCode = typeof row.settlement_bank === "string" ? row.settlement_bank.trim() : "";
  const storedAccount =
    typeof row.settlement_account === "string" ? row.settlement_account.trim() : "";
  const accountLast4 = /^\d{4}$/.test(storedAccount) ? storedAccount : "";
  const type = settlementType(row.settlement_type);
  const recipientCode =
    typeof row.transfer_recipient_code === "string" ? row.transfer_recipient_code.trim() : "";
  const ready = Boolean(
    bankCode && accountLast4 && type && recipientCode && row.settlement_verified === true,
  );

  return {
    configured: ready,
    verified: ready,
    type,
    bankCode,
    accountLast4,
  };
}
