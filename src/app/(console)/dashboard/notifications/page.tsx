import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { ConsoleHeader } from "@/components/dashboard/ConsoleHeader";
import { ConsoleShell } from "@/components/dashboard/ConsoleShell";
import { ConsoleTopbar } from "@/components/dashboard/ConsoleTopbar";
import { NotificationInbox } from "@/components/dashboard/NotificationInbox";
import { Icon } from "@/components/flash/Icon";
import {
  CONSOLE_APPLY_HREF,
  consoleBackTarget,
  consoleBusinesses,
} from "@/lib/flash/console";
import { readConsoleBusinesses } from "@/lib/flash/console-access";
import { getBusinessNotifications } from "@/lib/notifications/inbox";

export const metadata: Metadata = { title: "Business notifications" };
export const dynamic = "force-dynamic";

export default async function BusinessNotificationsPage() {
  const businesses = await readConsoleBusinesses();
  if (consoleBusinesses(businesses).length === 0) redirect(CONSOLE_APPLY_HREF);

  const back = consoleBackTarget(businesses);
  const items = await getBusinessNotifications();
  return (
    <ConsoleShell>
      <ConsoleTopbar name="Your business" businesses={businesses} />
      <ConsoleHeader
        title="Notifications"
        description="New orders and ticket sales across your businesses."
      />
      <Link
        href={back.href}
        className="mt-4 inline-flex min-h-11 items-center gap-1 text-[13px] font-bold text-brand-ink transition-colors hover:text-brand"
      >
        <Icon name="chevron-left" size={15} />
        {back.label}
      </Link>
      <NotificationInbox items={items} className="mt-2 px-0" />
    </ConsoleShell>
  );
}
