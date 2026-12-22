import type { Metadata } from "next";
import Link from "next/link";

import { JsonLd } from "@/components/seo/JsonLd";
import { pageSeo } from "@/lib/seo";
import { SITE_INDEX_GROUPS } from "@/lib/site-index";
import { breadcrumbNode, collectionNode } from "@/lib/structured-data";

const path = "/blog";
const title = "ScalDive blog and site index";
const description =
  "The index of ScalDive services, company information, help and policies — every public page in one place.";

export const metadata: Metadata = pageSeo({
  title,
  description,
  path,
  keywords: [
    "ScalDive blog",
    "ScalDive site index",
    "ScalDive services",
    "ScalDive help",
    "ScalDive policies",
    "ScalDive Wa",
  ],
});

function groupId(groupTitle: string): string {
  return `blog-group-${groupTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

export default function BlogPage() {
  const items = SITE_INDEX_GROUPS.flatMap((group) =>
    group.links.map((link) => ({ name: link.label, path: link.href })),
  );

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@graph": [
            collectionNode({
              name: "ScalDive site index",
              description,
              path,
              items,
            }),
            breadcrumbNode([
              { name: "ScalDive", path: "/" },
              { name: "Blog", path },
            ]),
          ],
        }}
      />
      <article className="mx-auto max-w-[860px] px-5 pb-16 pt-10">
        <header className="max-w-[720px]">
          <h1 className="text-[27px] font-bold leading-[1.1] tracking-[-0.03em] text-ink">
            ScalDive blog
          </h1>
          <p className="mt-4 text-[16px] leading-[1.65] text-ink-soft sm:text-[17px]">
            This is the index of ScalDive services, company information, help and policies. Every
            page below is an independent destination — browse by group to find what you need.
          </p>
        </header>

        <div className="mt-10 grid gap-x-10 gap-y-9 sm:grid-cols-2">
          {SITE_INDEX_GROUPS.map((group) => {
            const headingId = groupId(group.title);
            return (
              <section key={group.title} aria-labelledby={headingId} className="border-t border-line pt-6">
                <h2
                  id={headingId}
                  className="text-[20px] font-bold leading-tight tracking-[-0.02em] text-ink"
                >
                  {group.title}
                </h2>
                <ul className="mt-4 space-y-2.5">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href}
                        className="inline-flex text-[14px] leading-snug text-ink-soft underline-offset-4 transition-colors hover:text-brand-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </article>
    </>
  );
}
