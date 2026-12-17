import Link from "next/link";

import { FlashLogo } from "@/components/flash/FlashLogo";
import { operator } from "@/lib/legal/entity";

const columns = [
  {
    title: "Services",
    links: [
      { href: "/event-tickets-wa", label: "Event tickets in Wa" },
      { href: "/food-delivery-wa", label: "Food delivery in Wa" },
      { href: "/ride-hailing-wa", label: "Rides in Wa" },
      { href: "/parcel-delivery-wa", label: "Parcel delivery in Wa" },
      { href: "/things-to-do-in-wa", label: "Things to do in Wa" },
    ],
  },
  {
    title: "ScalDive",
    links: [
      { href: "/wa", label: "ScalDive in Wa" },
      { href: "/accra", label: "ScalDive in Accra" },
      { href: "/about", label: "About ScalDive" },
      { href: "/how-it-works", label: "How it works" },
      { href: "/for-business", label: "For venues, kitchens & drivers" },
      { href: "/contact", label: "Contact" },
      { href: "/faq", label: "Help & FAQ" },
    ],
  },
  {
    title: "Explore",
    links: [
      { href: "/events", label: "Browse events" },
      { href: "/food", label: "Browse kitchens" },
      { href: "/ride", label: "Book a ride" },
      { href: "/parcel", label: "Send a parcel" },
      { href: "/search", label: "Search ScalDive" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/terms", label: "Terms of Use" },
      { href: "/privacy", label: "Privacy Policy" },
      { href: "/cookies", label: "Cookie Policy" },
      { href: "/refunds", label: "Refunds & Cancellations" },
      { href: "/business-terms", label: "Business Terms" },
      { href: "/data-deletion", label: "Data Deletion" },
      { href: "/data-safety", label: "Data Safety" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="no-print border-t border-line bg-paper-deep/70">
      <div className="mx-auto max-w-[1120px] px-5 py-10">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[1.2fr_repeat(4,1fr)]">
          <div>
            <Link href="/" aria-label="ScalDive — home">
              <FlashLogo size="sm" />
            </Link>
            <p className="mt-3 max-w-[230px] text-[12.5px] leading-relaxed text-muted">
              Event tickets, food delivery, rides and parcel delivery in one app — built in Wa,
              Ghana.
            </p>
            <p className="mt-4 text-[11.5px] leading-relaxed text-muted-soft">
              {operator.address}
              <br />
              {operator.telephone}
            </p>
          </div>

          {columns.map((column) => (
            <div key={column.title}>
              <h2 className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted-soft">
                {column.title}
              </h2>
              <ul className="mt-3 space-y-2">
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-[12.5px] leading-snug text-ink-soft transition-colors hover:text-brand-ink"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-9 flex flex-col gap-2 border-t border-line pt-5 text-[11.5px] text-muted-soft sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} ScalMint. ScalDive is a ScalMint product.</p>
          <p>Wa, Upper West · Accra, Greater Accra · Ghana</p>
        </div>
      </div>
    </footer>
  );
}
