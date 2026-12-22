"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { FlashLogo } from "@/components/flash/FlashLogo";
import { Icon } from "@/components/flash/Icon";
import { SideRailPromo } from "@/components/flash/SideRailPromo";
import { isActivePath, navItems } from "@/lib/flash/navigation";
import type { PromoBanner } from "@/lib/flash/promo-banners";
import { cn } from "@/lib/utils";

/**
 * The desktop navigation rail.
 *
 * The social-app idiom the product asked for: a persistent left rail that
 * holds the brand, the destinations and the managed promo carousel below them,
 * so the centre column can stay a single readable stream. The account lives
 * once, in the top bar.
 */
export function SideRail({ promos }: { promos: PromoBanner[] }) {
  const pathname = usePathname();

  return (
    <aside className="no-print sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col border-r border-line/70 px-4 py-5 lg:flex">
      <Link href="/" className="shrink-0 px-2" aria-label="ScalDive — home">
        <FlashLogo />
      </Link>

      <nav aria-label="Primary" className="mt-8 flex shrink-0 flex-col gap-1">
        {navItems.map((item) => {
          const active = isActivePath(pathname, item.href);

          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "group flex h-11 items-center gap-3 rounded-[12px] px-3 text-[14px] transition-colors",
                active
                  ? "bg-surface font-semibold text-ink shadow-[0_1px_2px_rgb(23_26_31/0.05)]"
                  : "font-medium text-muted hover:bg-surface-2/70 hover:text-ink",
              )}
            >
              <Icon
                name={item.icon}
                size={20}
                filled={active}
                className={cn(
                  "shrink-0 transition-colors",
                  active ? "text-brand" : "text-icon-idle group-hover:text-ink",
                )}
              />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {promos.length > 0 ? (
        <div className="mt-auto min-h-0 overflow-y-auto pt-6 pb-2">
          <SideRailPromo banners={promos} />
        </div>
      ) : null}
    </aside>
  );
}
