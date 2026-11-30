import type { Metadata } from "next";

import { LegalPage } from "@/components/legal/LegalPage";
import { LEGAL_DOCUMENTS } from "@/lib/legal/documents";

export const metadata: Metadata = { title: "Terms of Use" };

const document = LEGAL_DOCUMENTS.terms;

export default function TermsPage() {
  return <LegalPage title={document.title} intro={document.intro} sections={document.sections} />;
}
