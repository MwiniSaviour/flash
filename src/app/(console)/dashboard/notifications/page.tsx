import type { Metadata } from "next";

import { ConsoleHeader } from "@/components/dashboard/ConsoleHeader";
import { ConsoleShell } from "@/components/dashboard/ConsoleShell";
import { ConsoleTopbar } from "@/components/dashboard/ConsoleTopbar";
import { NotificationInbox } from "@/components/dashboard/NotificationInbox";
import { getBusinessNotifications } from "@/lib/notifications/inbox";

export const metadata: Metadata = { title: "Business notifications" };
export const dynamic = "force-dynamic";

export default async function BusinessNotificationsPage() {
  const items = await getBusinessNotifications();
  return (
    <ConsoleShell>
      <ConsoleTopbar name="Your business" />
      <ConsoleHeader
        title="Notifications"
        description="New orders and ticket sales across your businesses."
      />
      <NotificationInbox items={items} className="mt-5 px-0" />
    </ConsoleShell>
  );
}
