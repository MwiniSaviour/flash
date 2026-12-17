import Link from "next/link";

import { FlashLogo } from "@/components/flash/FlashLogo";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { EFFECTIVE_DATE, operator } from "@/lib/legal/entity";

export type LegalBlock =
  | { kind: "p"; text: string }
  | { kind: "list"; items: string[] }
  | { kind: "sub"; text: string }
  | { kind: "table"; rows: [string, string][] };

export type LegalSection = { heading: string; blocks: LegalBlock[] };

const DOCUMENTS = [
  { href: "/terms", label: "Terms of Use" },
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/cookies", label: "Cookie Policy" },
  { href: "/refunds", label: "Refunds & Cancellations" },
  { href: "/business-terms", label: "Business Terms" },
  { href: "/data-deletion", label: "Data Deletion" },
  { href: "/data-safety", label: "Data Safety" },
];

function withLinks(text: string) {
  return text.split(/([\w.+-]+@[\w.-]+\.[a-zA-Z]{2,})/g).map((part, index) =>
    part.includes("@") ? (
      <a
        key={index}
        href={`mailto:${part}`}
        className="text-brand-ink underline underline-offset-2"
      >
        {part}
      </a>
    ) : (
      part
    ),
  );
}

export function LegalPage({
  title,
  intro,
  sections,
}: {
  title: string;
  intro: string;
  sections: LegalSection[];
}) {
  return (
    <>
    <main className="min-h-dvh bg-paper pb-16">
      <header className="border-b border-line bg-surface/70">
        <div className="mx-auto flex max-w-[760px] items-center justify-between px-5 py-4">
          <Link href="/" aria-label="ScalDive home">
            <FlashLogo size="sm" />
          </Link>
          <Link href="/faq" className="text-[12.5px] font-semibold text-brand-ink">
            Help & FAQ
          </Link>
        </div>
      </header>

      <article className="mx-auto max-w-[760px] px-5 pt-9">
        <h1 className="text-[27px] font-bold leading-[1.1] tracking-[-0.03em] text-ink">
          {title}
        </h1>
        <p className="mt-3 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-muted">
          Effective {EFFECTIVE_DATE} · ScalDive
        </p>
        <p className="mt-6 text-[15.5px] leading-[1.6] text-ink-soft">{intro}</p>

        <div className="mt-8 border-t border-line">
          {sections.map((section, index) => (
            <section key={section.heading} className="border-b border-line py-7">
              <h2 className="text-[20px] font-bold leading-tight tracking-[-0.02em] text-ink">
                {index + 1}. {section.heading}
              </h2>
              <div className="mt-4 space-y-4 text-[14px] leading-[1.75] text-ink-soft">
                {section.blocks.map((block, blockIndex) => {
                  if (block.kind === "sub") {
                    return (
                      <h3
                        key={blockIndex}
                        className="pt-2 text-[14.5px] font-bold leading-snug text-ink"
                      >
                        {withLinks(block.text)}
                      </h3>
                    );
                  }
                  if (block.kind === "list") {
                    return (
                      <ul key={blockIndex} className="ml-5 list-disc space-y-2 marker:text-muted">
                        {block.items.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    );
                  }
                  if (block.kind === "table") {
                    return (
                      <dl key={blockIndex} className="grid grid-cols-[minmax(120px,0.4fr)_1fr] gap-x-5 gap-y-2">
                        {block.rows.map(([term, value]) => (
                          <div key={term} className="contents">
                            <dt className="font-semibold text-ink">{term}</dt>
                            <dd>{value}</dd>
                          </div>
                        ))}
                      </dl>
                    );
                  }
                  return <p key={blockIndex}>{withLinks(block.text)}</p>;
                })}
              </div>
            </section>
          ))}
        </div>

        <p className="mt-8 text-[13px] leading-relaxed text-muted">
          Questions about these documents may be directed to {operator.email}. ScalDive is
          committed to resolving complaints promptly and, where they cannot be resolved
          internally, to cooperating with the relevant Ghanaian regulator.
        </p>
      </article>

      <nav aria-label="Legal documents" className="mx-auto mt-10 max-w-[760px] px-5">
        <p className="text-[12px] font-bold uppercase tracking-[0.06em] text-muted">
          Legal documents
        </p>
        <ul className="mt-3 flex flex-wrap gap-2">
          {DOCUMENTS.map((doc) => (
            <li key={doc.href}>
              <Link
                href={doc.href}
                className="inline-flex rounded-full border border-line bg-surface px-3.5 py-2 text-[12.5px] font-semibold text-ink transition hover:border-line-strong"
              >
                {doc.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </main>
    <SiteFooter />
    </>
  );
}
