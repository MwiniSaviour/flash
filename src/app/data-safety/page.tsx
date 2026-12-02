import type { Metadata } from "next";

import { pageSeo } from "@/lib/seo";

import { LegalPage } from "@/components/legal/LegalPage";
import { LEGAL_DOCUMENTS } from "@/lib/legal/documents";

export const metadata: Metadata = {
  ...pageSeo({ title: "Data Safety", path: "/data-safety" }),
};

const document = LEGAL_DOCUMENTS["data-safety"];

export default function DataSafetyPage() {
  return <LegalPage title={document.title} intro={document.intro} sections={document.sections} />;
}
