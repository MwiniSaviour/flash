import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

import { getEnv } from "@/lib/env";

/** Clerk's proxy. /admin* redirects to the shared ops console with ?project=flash on
 *  every host; ADMIN_HOST redirects "/" and 404s the rest except /sign-in and /api/webhooks. */
const clerk = clerkMiddleware();

const UNIFIED_ADMIN =
  process.env.NEXT_PUBLIC_SCALMART_ADMIN_URL?.replace(/\/+$/, "") ??
  "https://admin.ecommerce.scalmint.com/admin";

export default function proxy(request: NextRequest, event: NextFetchEvent) {
  const env = getEnv();
  const { pathname, hostname } = request.nextUrl;

  // The shared ops console serves both ScalMart and Flash. Send every admin
  // URL there with the Flash project selected, instead of rendering a second
  // dashboard with a second gate.
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    return NextResponse.redirect(`${UNIFIED_ADMIN}?project=flash`);
  }

  if (env.adminHost && hostname === env.adminHost && pathname === "/") {
    return NextResponse.redirect(`${UNIFIED_ADMIN}?project=flash`);
  }

  if (env.adminHost && hostname === env.adminHost) {
    const allowed =
      pathname.startsWith("/sign-in") || pathname.startsWith("/api/webhooks");
    if (!allowed) return new NextResponse(null, { status: 404 });
  }

  if (!env.clerkPublishableKey) return NextResponse.next();
  return clerk(request, event);
}

export const config = {
  matcher: [
    // Everything that is not a static asset.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|txt|map)).*)",
    // Route handlers and server actions.
    "/(api|trpc)(.*)",
  ],
};
