import type { Metadata } from "next";

import { BusinessDeleteManager } from "@/components/dashboard/BusinessDeleteManager";
import { ConsoleShell } from "@/components/dashboard/ConsoleShell";
import { ConsoleTopbar } from "@/components/dashboard/ConsoleTopbar";
import { readConsoleBusinesses } from "@/lib/flash/console-access";

export const metadata: Metadata = {
  title: "Your businesses",
  description: "Manage and delete the businesses you run.",
};

export default async function BusinessesPage() {
  const businesses = await readConsoleBusinesses();

  return (
    <ConsoleShell>
      <ConsoleTopbar name="Your businesses" businesses={businesses} />
      <BusinessDeleteManager businesses={businesses} />
    </ConsoleShell>
  );
}
