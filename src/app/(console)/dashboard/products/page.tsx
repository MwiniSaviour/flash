import { notFound, redirect } from "next/navigation";

import { ConsoleHeader } from "@/components/dashboard/ConsoleHeader";
import { ConsoleShell } from "@/components/dashboard/ConsoleShell";
import { ConsoleTopbar } from "@/components/dashboard/ConsoleTopbar";
import { SellerProducts } from "@/components/dashboard/SellerProducts";
import { CONSOLE_PRODUCTS_HREF, ownedConsoleKinds, productsEntryHref } from "@/lib/flash/console";
import { canOpenBusinessConsole, readConsoleBusinesses } from "@/lib/flash/console-access";
import { listMyEvents, listMyKitchens } from "@/lib/flash/repository";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "My products",
  description: "Create and manage the events and kitchens you sell on ScalDive.",
};

export default async function ProductsPage() {
  if (!(await canOpenBusinessConsole())) notFound();

  const businesses = await readConsoleBusinesses();
  const entry = productsEntryHref(businesses);
  if (entry !== CONSOLE_PRODUCTS_HREF) redirect(entry);

  const kinds = ownedConsoleKinds(businesses);
  const [events, restaurants] = await Promise.all([
    kinds.includes("events") ? listMyEvents() : [],
    kinds.includes("restaurant") ? listMyKitchens() : [],
  ]);
  return (
    <ConsoleShell>
      <ConsoleTopbar name="Your business" businesses={businesses} />
      <ConsoleHeader
        title="My products"
        description="Create and manage the products you sell."
      />
      <SellerProducts
        userId={businesses[0]?.userId ?? ""}
        events={events}
        restaurants={restaurants}
        kinds={kinds}
        eventsBusinessId={businesses.find((business) => business.kind === "events")?.id ?? ""}
        restaurantBusinessId={businesses.find((business) => business.kind === "restaurant")?.id ?? ""}
      />
    </ConsoleShell>
  );
}
