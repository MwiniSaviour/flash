import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { BannerAdmin } from "@/components/admin/BannerAdmin";
import { FlashLogo } from "@/components/flash/FlashLogo";
import { openBannerAdmin } from "@/lib/admin/banner-gate";
import { pageSeo } from "@/lib/seo";

export const metadata: Metadata = pageSeo({
  title: "Sidebar banners",
  description: "Manage the ScalDive sidebar promotions.",
  path: "/admin/banners",
  noindex: true,
});

export const dynamic = "force-dynamic";

export default async function AdminBannersPage() {
  const gate = await openBannerAdmin();
  if (gate.kind === "not-found") notFound();
  if (gate.kind === "redirect") redirect(gate.href);

  return (
    <main id="main-content" className="min-h-dvh bg-paper">
      <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
          <Link
            href="/"
            aria-label="ScalDive home"
            className="rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            <FlashLogo size="sm" />
          </Link>
          <Link
            href="/"
            className="inline-flex h-10 items-center rounded-control border border-line-strong bg-surface px-3.5 text-[13px] font-semibold text-ink transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
          >
            Back to ScalDive
          </Link>
        </header>

        <div className="mt-7">
          <h1 className="text-[26px] font-extrabold tracking-tight text-ink sm:text-[32px]">
            Sidebar banners
          </h1>
          <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-muted">
            Manage the promos shown below the sidebar navigation on desktop. The app picks
            active banners inside their date window, ordered by position.
          </p>
        </div>

        <div className="mt-6">
          {gate.kind === "unavailable" ? (
            <section
              role="status"
              className="rounded-card border border-line bg-surface p-6 shadow-card"
            >
              <h2 className="text-[16px] font-bold text-ink">Banner management is unavailable</h2>
              <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-muted">
                The database is not connected for this deployment, so banners cannot be read or
                changed. Nothing was modified.
              </p>
            </section>
          ) : (
            <BannerAdmin banners={gate.banners} />
          )}
        </div>
      </div>
    </main>
  );
}
