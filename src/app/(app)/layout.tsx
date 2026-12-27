import { BottomNav } from "@/components/flash/BottomNav";
import { RightRail } from "@/components/flash/RightRail";
import { SideRail } from "@/components/flash/SideRail";
import { TopBar } from "@/components/flash/TopBar";
import { OfflineBanner } from "@/components/offline/OfflineBanner";
import { OfflineSnapshotWriter } from "@/components/offline/OfflineSnapshotWriter";
import { CartProvider } from "@/lib/cart";
import { BookingProvider } from "@/lib/booking";
import { LocationProvider } from "@/components/flash/LocationProvider";
import type { FlashUser } from "@/lib/flash/types";
import { publicReads } from "@/lib/flash/public-reads";
import { displaySettings } from "@/lib/payments/commission";

/**
 * Every screen in ScalDive reads the database, so nothing here can be
 * prerendered: a ticket booked at 10:00 has to show up on the Bookings screen
 * at 10:01, not at the next build.
 */
export const dynamic = "force-dynamic";

/** What the rails render for a visitor who has not signed in yet. */
const GUEST: FlashUser = {
  id: "guest",
  name: "Guest",
  email: "",
  avatarUrl: "",
  memberSince: "",
  notificationsEnabled: false,
};

/**
 * The ScalDive shell.
 *
 * On the phone this is a single column with a fixed bottom tab bar. From `lg`
 * the same content is re-composed into the desktop idiom the product asked for:
 * a left navigation rail, a central column and a right rail - no stretched
 * phone frame, no duplicated navigation.
 *
 * The full shell renders for guests too; only the account surfaces (profile,
 * tracking, checkout) ask them to sign in. The booking sheet lives here as
 * well, so its provider must wrap every screen, signed in or not.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [account, quote, savedPlaces, rideSuggestions, settings, promos] = await Promise.all([
    publicReads.currentUser(),
    publicReads.rideQuote(),
    publicReads.savedPlaces(),
    publicReads.rideSuggestions(),
    Promise.resolve(displaySettings()),
    publicReads.promoBanners(),
  ]);

  const user = account ?? GUEST;

  return (
    <CartProvider>
      <BookingProvider
        quote={quote}
        savedPlaces={savedPlaces}
        rideSuggestions={rideSuggestions}
        rates={settings}
      >
        <OfflineSnapshotWriter />
        <div className="min-h-dvh">
          <div className="mx-auto flex w-full max-w-[1440px]">
            <SideRail promos={promos} />

            <div className="min-w-0 flex-1">
              <TopBar user={user} />
              <OfflineBanner />

              <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-6 lg:px-6">
                <main
                  id="main-content"
                  className="mx-auto w-full min-w-0 max-w-[680px] overflow-x-hidden pb-[calc(96px+env(safe-area-inset-bottom,0px))] lg:pb-16"
                >
                  {account ? <LocationProvider>{children}</LocationProvider> : children}
                </main>

                <RightRail />
              </div>
            </div>
          </div>

          <BottomNav />
        </div>
      </BookingProvider>
    </CartProvider>
  );
}
