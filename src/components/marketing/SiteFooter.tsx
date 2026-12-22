import Link from "next/link";

import { FlashLogo } from "@/components/flash/FlashLogo";
import { Icon } from "@/components/flash/Icon";
import { operator } from "@/lib/legal/entity";

export function SiteFooter() {
  return (
    <footer className="no-print border-t border-line bg-paper-deep/70">
      <div className="mx-auto max-w-[1120px] px-5 py-10">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <Link href="/" aria-label="ScalDive — home">
              <FlashLogo size="sm" />
            </Link>
            <p className="mt-3 max-w-[260px] text-[12.5px] leading-relaxed text-muted">
              Event tickets, food delivery, rides and parcel delivery in one app — built in Wa,
              Ghana.
            </p>
            <p className="mt-4 text-[11.5px] leading-relaxed text-muted-soft">
              {operator.address}
              <br />
              {operator.telephone}
            </p>
          </div>

          <Link
            href="/blog"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 self-start rounded-control border border-line bg-surface px-3.5 text-[12.5px] font-semibold text-ink-soft transition-colors hover:border-line-strong hover:text-brand-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Blog
            <Icon name="arrow-right" size={14} />
          </Link>
        </div>

        <div className="mt-9 flex flex-col gap-2 border-t border-line pt-5 text-[11.5px] text-muted-soft sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} ScalMint. ScalDive is a ScalMint product.</p>
          <p>Wa, Upper West Region · Ghana</p>
        </div>
      </div>
    </footer>
  );
}
