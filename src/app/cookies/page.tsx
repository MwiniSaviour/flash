import type { Metadata } from "next";

import { pageSeo } from "@/lib/seo";

import { LegalPage } from "@/components/legal/LegalPage";
import { LEGAL_DOCUMENTS } from "@/lib/legal/documents";

export const metadata: Metadata = {
  ...pageSeo({ title: "Cookie Policy", path: "/cookies" }),
};

const document = LEGAL_DOCUMENTS.cookies;

export default function CookiesPage() {
  return <LegalPage title={document.title} intro={document.intro} sections={document.sections} />;
}
