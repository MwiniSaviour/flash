import type { Metadata } from "next";

import { LegalPage } from "@/components/legal/LegalPage";
import { LEGAL_DOCUMENTS } from "@/lib/legal/documents";

export const metadata: Metadata = { title: "Business Terms" };

const document = LEGAL_DOCUMENTS["business-terms"];

export default function BusinessTermsPage() {
  return <LegalPage title={document.title} intro={document.intro} sections={document.sections} />;
}
