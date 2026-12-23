import Link from "next/link";

import { Icon } from "@/components/flash/Icon";
import { consoleBusinesses, consoleHref } from "@/lib/flash/console";
import type { Business } from "@/lib/flash/types";
import { cn } from "@/lib/utils";

/**
 * The business switcher.
 *
 * A manager can own more than one kitchen or events company. Every console
 * gets its own URL, so switching is just a link — no client state, no cookie,
 * nothing to keep in sync. Pending and declined businesses are listed too:
 * their console opens so the owner can see it while the application is read.
 */
export function BusinessSwitcher({
  businesses,
  currentId,
  className,
}: {
  businesses: Business[];
  currentId?: string;
  className?: string;
}) {
  const consoles = consoleBusinesses(businesses);
  if (consoles.length < 2) return null;

  return (
    <nav
      aria-label="Switch business"
      className={cn(
        "min-w-0 max-w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className,
      )}
    >
      <ul className="inline-flex w-max items-center gap-0.5 rounded-full border border-line/80 bg-surface-2/70 p-1">
        {consoles.map((business) => {
          const current = business.id === currentId;

          return (
            <li key={business.id}>
              <Link
                href={consoleHref(business.kind, business.id)}
                aria-current={current ? "page" : undefined}
                title={business.name}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[12.5px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
                  current
                    ? "bg-brand-solid text-brand-fg shadow-[0_1px_2px_rgb(23_26_31/0.08)]"
                    : "text-muted hover:bg-surface hover:text-ink",
                )}
              >
                <Icon
                  name={business.kind === "restaurant" ? "bowl" : "ticket"}
                  size={15}
                  className={cn("shrink-0", current ? "text-white" : "text-current")}
                />
                <span className="max-w-[9.5rem] truncate">{business.name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
