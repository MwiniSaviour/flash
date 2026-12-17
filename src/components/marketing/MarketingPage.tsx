import Link from "next/link";

export type MarketingSection = {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  links?: { href: string; label: string }[];
};

export type MarketingFaq = { question: string; answer: string };

export function MarketingPage({
  title,
  intro,
  sections,
  faqs,
  cta,
}: {
  title: string;
  intro: string;
  sections: MarketingSection[];
  faqs?: MarketingFaq[];
  cta?: { href: string; label: string };
}) {
  return (
    <article className="mx-auto max-w-[860px] px-5 pb-16 pt-10">
      <header className="max-w-[720px]">
        <h1 className="text-[27px] font-bold leading-[1.1] tracking-[-0.03em] text-ink">
          {title}
        </h1>
        <p className="mt-4 text-[16px] leading-[1.65] text-ink-soft sm:text-[17px]">{intro}</p>
        {cta ? (
          <Link
            href={cta.href}
            className="mt-6 inline-flex h-11 items-center rounded-[11px] bg-brand-solid px-5 text-[13.5px] font-bold text-white transition-colors hover:bg-brand-solid-hover"
          >
            {cta.label}
          </Link>
        ) : null}
      </header>

      <div className="mt-10 space-y-10">
        {sections.map((section) => (
          <section key={section.heading} className="border-t border-line pt-7">
            <h2 className="text-[22px] font-bold leading-tight tracking-[-0.02em] text-ink">
              {section.heading}
            </h2>
            {section.paragraphs?.map((paragraph) => (
              <p key={paragraph} className="mt-3 text-[14.5px] leading-[1.75] text-ink-soft">
                {paragraph}
              </p>
            ))}
            {section.bullets ? (
              <ul className="mt-4 space-y-2.5">
                {section.bullets.map((bullet) => (
                  <li
                    key={bullet}
                    className="flex gap-3 text-[14.5px] leading-[1.65] text-ink-soft"
                  >
                    <span className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            {section.links ? (
              <div className="mt-5 flex flex-wrap gap-2">
                {section.links.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-4 text-[12.5px] font-semibold text-brand-ink transition-colors hover:border-line-strong"
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            ) : null}
          </section>
        ))}
      </div>

      {faqs?.length ? (
        <section className="mt-10 border-t border-line pt-7">
          <h2 className="text-[22px] font-bold leading-tight tracking-[-0.02em] text-ink">
            Common questions
          </h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            {faqs.map((faq) => (
              <div key={faq.question} className="rounded-card border border-line bg-surface p-4">
                <h3 className="text-[14px] font-bold leading-snug text-ink">{faq.question}</h3>
                <p className="mt-2 text-[13px] leading-[1.65] text-muted">{faq.answer}</p>
              </div>
            ))}
          </div>
        </section>
      ) : null}
    </article>
  );
}
