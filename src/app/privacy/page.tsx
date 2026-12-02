import type { Metadata } from "next";

import { pageSeo } from "@/lib/seo";

import { LegalPage } from "@/components/legal/LegalPage";
import { LEGAL_DOCUMENTS } from "@/lib/legal/documents";

export const metadata: Metadata = {
  ...pageSeo({ title: "Privacy Policy", path: "/privacy" }),
};

const document = LEGAL_DOCUMENTS.privacy;

export default function PrivacyPage() {
  return <LegalPage title={document.title} intro={document.intro} sections={document.sections} />;
}
