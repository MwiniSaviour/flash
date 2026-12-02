import type { Metadata } from "next";

import { pageSeo } from "@/lib/seo";

import { LegalPage } from "@/components/legal/LegalPage";
import { LEGAL_DOCUMENTS } from "@/lib/legal/documents";

export const metadata: Metadata = {
  ...pageSeo({ title: "Business Terms", path: "/business-terms" }),
};

const document = LEGAL_DOCUMENTS["business-terms"];

export default function BusinessTermsPage() {
  return <LegalPage title={document.title} intro={document.intro} sections={document.sections} />;
}
