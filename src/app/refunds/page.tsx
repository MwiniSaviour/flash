import type { Metadata } from "next";

import { LegalPage } from "@/components/legal/LegalPage";
import { LEGAL_DOCUMENTS } from "@/lib/legal/documents";

export const metadata: Metadata = { title: "Refunds & Cancellations" };

const document = LEGAL_DOCUMENTS.refunds;

export default function RefundsPage() {
  return <LegalPage title={document.title} intro={document.intro} sections={document.sections} />;
}
