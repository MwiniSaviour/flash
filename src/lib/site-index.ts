export type SiteIndexGroup = {
  title: string;
  links: { href: string; label: string }[];
};

/** The 23 independent public destinations collected on the /blog index. */
export const SITE_INDEX_GROUPS: SiteIndexGroup[] = [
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
