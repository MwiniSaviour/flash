"use client";

import { usePathname } from "next/navigation";

import { BottomNav } from "@/components/flash/BottomNav";

/**
 * The consumer bottom bar still wraps the console routes that are not business
 * dashboards, while every dashboard renders its own phone navigation.
 */
export function ConsoleRootNav() {
  const pathname = usePathname();

  if (pathname === "/dashboard" || pathname.startsWith("/dashboard/")) return null;

  return <BottomNav />;
}
