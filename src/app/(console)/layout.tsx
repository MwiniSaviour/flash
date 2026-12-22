import { notFound } from "next/navigation";

import { ConsoleRootNav } from "@/components/dashboard/ConsoleRootNav";
import { canOpenBusinessConsole } from "@/lib/flash/console-access";

/**
 * The console shell.
 *
 * Business screens leave the social app's rails and top bar behind. Each
 * dashboard supplies its own phone navigation; routes outside the dashboard
 * keep the consumer bottom bar. From `lg` the page supplies its own sidebar.
 * Nothing here can be prerendered — a ticket confirmed at 10:00 must show as
 * confirmed at 10:01.
 */
export const dynamic = "force-dynamic";

export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  // The business console opens for business owners, sellers and admins, and for
  // an applicant who already owns a business while their Clerk role refreshes.
  // A signed-out visitor or a plain customer with no business still gets a 404.
  if (!(await canOpenBusinessConsole())) notFound();

  return (
    <div className="min-h-dvh">
      {children}
      <ConsoleRootNav />
    </div>
  );
}
