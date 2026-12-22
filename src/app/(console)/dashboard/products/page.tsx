import { notFound } from "next/navigation";

import { ConsoleHeader } from "@/components/dashboard/ConsoleHeader";
import { ConsoleShell } from "@/components/dashboard/ConsoleShell";
import { ConsoleTopbar } from "@/components/dashboard/ConsoleTopbar";
import { SellerProducts } from "@/components/dashboard/SellerProducts";
import { canOpenBusinessConsole } from "@/lib/flash/console-access";
import { listMyEvents, listMyKitchens } from "@/lib/flash/repository";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "My products",
  description: "Create and manage the events and kitchens you sell on ScalDive.",
};

export default async function ProductsPage() {
  if (!(await canOpenBusinessConsole())) notFound();

  const [events, restaurants] = await Promise.all([listMyEvents(), listMyKitchens()]);
  return (
    <ConsoleShell>
      <ConsoleTopbar name="Your business" />
      <ConsoleHeader
        title="My products"
        description="Create and manage the products you sell."
      />
      <SellerProducts events={events} restaurants={restaurants} />
    </ConsoleShell>
  );
}
