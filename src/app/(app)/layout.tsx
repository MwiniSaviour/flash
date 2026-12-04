import Link from "next/link";

import { BottomNav } from "@/components/flash/BottomNav";
import { FlashLogo } from "@/components/flash/FlashLogo";
import { RightRail } from "@/components/flash/RightRail";
import { SideRail } from "@/components/flash/SideRail";
import { TopBar } from "@/components/flash/TopBar";
import { CartProvider } from "@/lib/cart";
import { BookingProvider } from "@/lib/booking";
import { LocationProvider } from "@/components/flash/LocationProvider";
import { publicReads } from "@/lib/flash/public-reads";
import { displaySettings } from "@/lib/payments/commission";

/**
 * Every screen in ScalDive reads the database, so nothing here can be
 * prerendered: a ticket booked at 10:00 has to show up on the Bookings screen
 * at 10:01, not at the next build.
 */
export const dynamic = "force-dynamic";

/**
 * The ScalDive shell.
 *
 * On the phone this is a single column with a fixed bottom tab bar. From `lg`
 * the same content is re-composed into the desktop idiom the product asked for:
 * a left navigation rail, a central column and a right rail - no stretched
 * phone frame, no duplicated navigation.
 *
 * The booking sheet lives here too: booking a ride or sending a parcel opens
 * over the screen the customer came from, so the quote and the saved places
 * are read once for the whole app.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [user, quote, savedPlaces, settings] = await Promise.all([
    publicReads.currentUser(),
    publicReads.rideQuote(),
    publicReads.savedPlaces(),
    Promise.resolve(displaySettings()),
  ]);

  // The providers wrap BOTH shells. Home and Track render booking controls even
  // for a signed-out visitor, so the signed-out branch must not drop
  // BookingProvider (or the page throws "useBooking must be called inside
  // <BookingProvider>").
  const shell = user ? (
    <LocationProvider>
    <div className="min-h-dvh">
      <div className="mx-auto flex w-full max-w-[1440px]">
        <SideRail user={user} />

        <div className="min-w-0 flex-1">
          <TopBar user={user} />

          <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-6 lg:px-6">
            <main
              id="main-content"
              className="mx-auto w-full min-w-0 max-w-[680px] overflow-x-hidden pb-[calc(96px+env(safe-area-inset-bottom,0px))] lg:pb-16"
            >
              {children}
            </main>

            <RightRail />
          </div>
        </div>
      </div>

      <BottomNav />
    </div>
    </LocationProvider>
  ) : (
    // A crawler or signed-out visitor still gets the public shell and pages.
    // No account data is invented: the rail simply asks them to sign in.
    <div className="min-h-dvh">
      <header className="flex items-center justify-between border-b border-line/70 px-5 py-3.5">
        <Link href="/" aria-label="ScalDive - home">
          <FlashLogo />
        </Link>
        <Link
          href="/sign-in"
          className="inline-flex h-9 items-center rounded-full bg-brand-solid px-4 text-[12.5px] font-bold text-white"
        >
          Sign in
        </Link>
      </header>
      <main id="main-content" className="mx-auto w-full max-w-[680px] px-5 pb-28 pt-6">
        {children}
      </main>
      <BottomNav />
    </div>
  );

  return (
    <CartProvider>
      <BookingProvider quote={quote} savedPlaces={savedPlaces} rates={settings}>
        {shell}
      </BookingProvider>
    </CartProvider>
  );
}
