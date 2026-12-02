import type { Metadata } from "next";

import { pageSeo } from "@/lib/seo";

import { LegalPage } from "@/components/legal/LegalPage";
import { LEGAL_DOCUMENTS } from "@/lib/legal/documents";

export const metadata: Metadata = {
  ...pageSeo({ title: "Refunds & Cancellations", path: "/refunds" }),
};

const document = LEGAL_DOCUMENTS.refunds;

export default function RefundsPage() {
  return <LegalPage title={document.title} intro={document.intro} sections={document.sections} />;
}
