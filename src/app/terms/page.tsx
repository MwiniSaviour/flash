import type { Metadata } from "next";

import { pageSeo } from "@/lib/seo";

import { LegalPage } from "@/components/legal/LegalPage";
import { LEGAL_DOCUMENTS } from "@/lib/legal/documents";

export const metadata: Metadata = {
  ...pageSeo({ title: "Terms of Use", path: "/terms" }),
};

const document = LEGAL_DOCUMENTS.terms;

export default function TermsPage() {
  return <LegalPage title={document.title} intro={document.intro} sections={document.sections} />;
}
