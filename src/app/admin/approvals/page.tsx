import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { ApplicationTable } from "@/components/admin/ApplicationTable";
import { FlashLogo } from "@/components/flash/FlashLogo";
import { Icon } from "@/components/flash/Icon";
import { openApprovalsAdmin } from "@/lib/admin/approvals-gate";
import { pageSeo } from "@/lib/seo";

const DEFAULT_ADMIN_URL = "https://admin.ecommerce.scalmint.com/admin";

export const metadata: Metadata = pageSeo({
  title: "Business approvals",
  description: "Review kitchens and events companies applying to publish on ScalDive.",
  path: "/admin/approvals",
  noindex: true,
});

export const dynamic = "force-dynamic";

export default async function AdminApprovalsPage() {
  const gate = await openApprovalsAdmin();
  if (gate.kind === "not-found") notFound();
  if (gate.kind === "redirect") redirect(gate.href);

  const applications = gate.kind === "ready" ? gate.applications : [];
  const pending = applications.filter((application) => application.status === "pending").length;
  const sharedAdmin = `${(process.env.NEXT_PUBLIC_SCALMART_ADMIN_URL ?? DEFAULT_ADMIN_URL).replace(
    /\/+$/,
    "",
  )}?project=flash`;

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
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={sharedAdmin}
              className="inline-flex h-10 items-center rounded-control border border-line-strong bg-surface px-3.5 text-[13px] font-semibold text-ink transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Shared ops console
            </a>
            <Link
              href="/"
              className="inline-flex h-10 items-center rounded-control border border-line-strong bg-surface px-3.5 text-[13px] font-semibold text-ink transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            >
              Back to ScalDive
            </Link>
          </div>
        </header>

        <div className="mt-7">
          <h1 className="text-[26px] font-extrabold tracking-tight text-ink sm:text-[32px]">
            Business approvals
          </h1>
          <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-muted">
            Review kitchens and events companies applying to publish on ScalDive. Pending
            applications appear first, and approving one unlocks its console straight away.
          </p>
        </div>

        <div className="mt-6">
          {gate.kind === "unavailable" ? (
            <section
              role="status"
              className="rounded-card border border-line bg-surface p-6 shadow-card"
            >
              <h2 className="text-[16px] font-bold text-ink">Applications are unavailable</h2>
              <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-muted">
                The database is not connected for this deployment, so applications cannot be read
                or decided. Nothing was modified.
              </p>
            </section>
          ) : (
            <>
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-warning-soft px-2.5 py-1 text-[11.5px] font-semibold leading-none text-warning">
                  <Icon name="clock" size={12} />
                  {pending} waiting for review
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-[11.5px] font-semibold leading-none text-muted">
                  {applications.length} total
                </span>
              </div>
              <ApplicationTable rows={applications} />
            </>
          )}
        </div>
      </div>
    </main>
  );
}
