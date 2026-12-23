import { redirect } from "next/navigation";

import { consoleEntryHref } from "@/lib/flash/console";
import { readConsoleBusinesses } from "@/lib/flash/console-access";

/** Sends every visitor through the shared count-based console target. */
export default async function RestaurantConsoleIndex() {
  redirect(consoleEntryHref(await readConsoleBusinesses()));
}
