"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { Icon, type IconName } from "@/components/flash/Icon";
import {
  CONSOLE_PRIMARY_PATHS,
  CONSOLE_SECTIONS,
  consoleHref,
  type ConsoleKind,
} from "@/lib/flash/console";
import { cn } from "@/lib/utils";

const NAV_CLASS =
  "no-print fixed inset-x-0 bottom-0 z-30 border-t border-line/80 bg-paper/95 pb-[max(env(safe-area-inset-bottom),0px)] backdrop-blur-xl lg:hidden";

const HUB_TABS: { href: string; label: string; icon: IconName; exact?: boolean }[] = [
  { href: "/dashboard", label: "Business", icon: "dashboard", exact: true },
  { href: "/dashboard/products", label: "Products", icon: "store" },
  { href: "/dashboard/notifications", label: "Alerts", icon: "bell" },
];

export function ConsoleBottomNav({
  kind,
  businessId,
}: {
  kind?: ConsoleKind;
  businessId?: string;
}) {
  const pathname = usePathname();

  if (!kind || !businessId) {
    return (
      <nav aria-label="Business sections" className={NAV_CLASS}>
        <ul className="mx-auto grid h-[68px] max-w-[420px] grid-cols-3 items-stretch px-1.5 py-1.5">
          {HUB_TABS.map((tab) => {
            const active = tab.exact
              ? pathname === tab.href
              : pathname === tab.href || pathname.startsWith(`${tab.href}/`);

            return (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-full flex-col items-center justify-center gap-1 rounded-[12px] px-1 text-center transition active:scale-[0.97]",
                    active ? "text-brand" : "text-muted hover:text-ink",
                  )}
                >
                  <Icon name={tab.icon} size={20} filled={active} className="shrink-0" />
                  <span
                    className={cn(
                      "whitespace-nowrap text-[10.5px] leading-none tracking-[0.01em]",
                      active ? "font-semibold text-brand" : "font-medium text-muted",
                    )}
                  >
                    {tab.label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    );
  }

  const base = consoleHref(kind, businessId);
  const tabPaths = new Set(CONSOLE_PRIMARY_PATHS[kind]);
  const tabs = CONSOLE_SECTIONS[kind].filter((section) => tabPaths.has(section.path));

  return (
    <nav aria-label={`${kind === "events" ? "Events" : "Kitchen"} console sections`} className={NAV_CLASS}>
      <ul className="mx-auto grid h-[68px] max-w-[520px] grid-cols-5 items-stretch px-1.5 py-1.5">
        {tabs.map((section) => {
          const href = consoleHref(kind, businessId, section.path);
          const active =
            section.path === ""
              ? pathname === base || pathname === `${base}/`
              : pathname === href || pathname.startsWith(`${href}/`);

          return (
            <li key={section.path}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-full flex-col items-center justify-center gap-1 rounded-[12px] px-0.5 text-center transition active:scale-[0.97]",
                  active ? "text-brand" : "text-muted hover:text-ink",
                )}
              >
                <Icon name={section.icon} size={20} filled={active} className="shrink-0" />
                <span
                  className={cn(
                    "max-w-full truncate text-[10px] leading-none tracking-[0.01em] sm:text-[10.5px]",
                    active ? "font-semibold text-brand" : "font-medium text-muted",
                  )}
                >
                  {section.shortLabel ?? section.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
