import type { Metadata } from "next";

import { pageSeo } from "@/lib/seo";

import { BusinessApplicationForm } from "@/components/dashboard/BusinessApplicationForm";

export const metadata: Metadata = {
  ...pageSeo({
    title: "Apply to Run a Business on ScalDive in Wa & Accra",
    absoluteTitle: true,
    description:
      "Apply to list a venue, kitchen or transport business on ScalDive. Publish what you sell, set prices and manage bookings in Wa and Accra.",
    path: "/business/apply",
  }),
};

/**
 * The application.
 *
 * The way a customer becomes a business: one form, and the console opens as
 * soon as the team approves it.
 */
export default async function ApplyPage() {
  return (
    <div className="px-5 pb-8 pt-4">
      <header>
        <p className="text-[12.5px] font-medium text-muted">Run a business on ScalDive</p>
        <h1 className="mt-0.5 text-[27px] font-bold leading-[1.1] tracking-[-0.03em] text-ink">
          Apply once, run it properly
        </h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
          Tell us what you run and we will open your console: post what you sell, set your prices,
          put an offer on and take the orders that come in.
        </p>
      </header>

      <div className="mt-6">
        <BusinessApplicationForm />
      </div>
    </div>
  );
}
