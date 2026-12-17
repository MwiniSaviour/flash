import Link from "next/link";

import { FlashLogo } from "@/components/flash/FlashLogo";

const links = [
  { href: "/events", label: "Events" },
  { href: "/food", label: "Food" },
  { href: "/ride", label: "Rides" },
  { href: "/parcel", label: "Parcels" },
  { href: "/wa", label: "Wa" },
  { href: "/about", label: "About" },
  { href: "/faq", label: "Help" },
];

export function SiteHeader() {
  return (
    <header className="no-print sticky top-0 z-40 border-b border-line/70 bg-paper/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1120px] items-center gap-5 px-5">
        <Link href="/" aria-label="ScalDive — home" className="shrink-0">
          <FlashLogo size="sm" />
        </Link>

        <nav aria-label="Site" className="hidden items-center gap-0.5 md:flex">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-full px-3 py-2 text-[13px] font-semibold text-muted transition-colors hover:bg-surface-2 hover:text-ink"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Link
            href="/faq"
            className="rounded-full px-3 py-2 text-[12.5px] font-semibold text-muted md:hidden"
          >
            Help
          </Link>
          <Link
            href="/sign-in"
            className="inline-flex h-9 items-center rounded-full bg-brand-solid px-4 text-[12.5px] font-bold text-white transition-colors hover:bg-brand-solid-hover"
          >
            Sign in
          </Link>
        </div>
      </div>
    </header>
  );
}
