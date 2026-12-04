import type { Metadata } from "next";

import {
  NotificationInbox,
  NotificationPreference,
} from "@/components/dashboard/NotificationInbox";
import { EnablePushButton } from "@/components/flash/EnablePushButton";
import { ProfilePageHeader } from "@/components/dashboard/ProfilePageHeader";
import { SignInPrompt } from "@/components/flash/SignInPrompt";
import { getNotifications } from "@/lib/flash/notifications";
import { publicReads } from "@/lib/flash/public-reads";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const user = await publicReads.currentUser();

  if (!user) {
    return (
      <SignInPrompt
        title="Sign in to see notifications"
        body="Sign in to see order, ticket and ride updates and to turn on push alerts."
      />
    );
  }

  const { items } = await getNotifications();

  return (
    <>
      <ProfilePageHeader
        title="Notifications"
        subtitle="Things that need your attention across ScalDive."
      />
      <NotificationPreference enabled={user.notificationsEnabled} />
      <div className="mt-3">
        <EnablePushButton />
      </div>
      <NotificationInbox items={items} />
    </>
  );
}
