import { getEnv } from "@/lib/env";

/**
 * Operator details for the published legal documents and Play Store listing.
 *
 * Registering with the Data Protection Commission and appointing a Data
 * Protection Supervisor are obligations under the Data Protection Act, 2012
 * (Act 843). The DPC registration number is not yet assigned and is stated as
 * such rather than invented. See docs/legal/PUBLICATION-NOTES.md.
 */
export const operator = {
  tradingName: "ScalDive",
  legalName: "ScalMint",
  legalStatus: "[Insert legal status]",
  registrationNumber: "[Insert company registration number]",
  dpcNumber: "Not yet assigned",
  address: "Piisi, Wa, Ghana",
  telephone: "0552703858",
  email: getEnv().supportEmail ?? "scaldive-support@scalmint.com",
  dataProtectionContact: "0552703858 (Data Protection Supervisor)",
} as const;

export const EFFECTIVE_DATE = "30 November 2026";
