import Link from "next/link";

import { ProfileControl } from "@/components/auth/ProfileControl";
import { Icon } from "@/components/flash/Icon";
import { publicReads } from "@/lib/flash/public-reads";
import { getBusinessUnreadCount } from "@/lib/notifications/inbox";
import { CONSOLE_BUSINESSES_HREF, type ConsoleKind } from "@/lib/flash/console";
import type { Business, FlashUser } from "@/lib/flash/types";

import { BusinessSwitcher } from "./BusinessSwitcher";
import { ConsoleMobileNav } from "./ConsoleMobileNav";

const GUEST: FlashUser = {
  id: "guest",
  name: "Guest",
  email: "",
  avatarUrl: "",
  memberSince: "",
  notificationsEnabled: false,
};

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/**
 * The console's top bar.
 *
 * The shop and the person working on it live here. The hamburger is part of
 * this sticky bar, so it never scrolls out of view. The account control moved
 * up from the sidebar.
 */
export async function ConsoleTopbar({
  name,
  kind,
  businessId,
  businesses = [],
  currentId,
}: {
  name: string;
  kind?: ConsoleKind;
  businessId?: string;
  businesses?: Business[];
  currentId?: string;
}) {
  const [account, unread] = await Promise.all([
    publicReads.currentUser(),
    getBusinessUnreadCount().catch((error) => {
      console.error("[console] unread count read failed; serving fallback", error);
      return 0;
    }),
  ]);
  const user = account ?? GUEST;
  const firstName = account?.name.trim().split(/\s+/)[0] || "there";

  return (
    <header className="no-print sticky top-0 z-30 -mx-5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-line/70 bg-paper/95 px-5 py-3 backdrop-blur-xl lg:-mx-8 lg:flex-nowrap lg:px-8">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[17px] font-bold leading-tight tracking-[-0.02em] text-ink">
          {name}
        </p>
        <p className="mt-0.5 truncate text-[12px] text-muted">
          {greeting()}, {firstName}
        </p>
      </div>

      <div
        data-console-actions
        className="contents lg:flex lg:shrink-0 lg:items-center lg:gap-1.5"
      >
        <BusinessSwitcher
          businesses={businesses}
          currentId={currentId}
          className="order-last w-full lg:order-none lg:w-auto lg:shrink-0"
        />

        <div className="flex shrink-0 items-center gap-1.5">
          <Link
            href={CONSOLE_BUSINESSES_HREF}
            aria-label="Manage businesses"
            className="grid h-11 w-11 place-items-center rounded-full border border-line bg-surface text-icon-idle transition hover:border-line-strong lg:h-9 lg:w-9"
          >
            <Icon name="store" size={18} />
          </Link>
          <Link
            href="/dashboard/notifications"
            aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
            className="relative grid h-11 w-11 place-items-center rounded-full border border-line bg-surface text-icon-idle transition hover:border-line-strong lg:h-9 lg:w-9"
          >
            <Icon name="bell" size={18} />
            {unread ? (
              <span className="absolute -right-0.5 -top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand-solid px-1 text-[10px] font-bold text-white">
                {unread > 9 ? "9+" : unread}
              </span>
            ) : null}
          </Link>
          {kind && businessId ? (
            <ConsoleMobileNav kind={kind} businessId={businessId} />
          ) : null}

          <div className="flex items-center gap-2 pr-1">
            <ProfileControl user={user} size={36} />
            <span className="hidden text-[13px] font-semibold text-ink sm:block">Account</span>
          </div>
        </div>
      </div>
    </header>
  );
}
