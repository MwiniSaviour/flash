import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";

import { isAdminHostAllowedPath, isLocalAdminPath } from "@/lib/admin/routes";
import { getEnv } from "@/lib/env";

/** Clerk's proxy. On the main app, /admin and /admin/approvals render the
 *  Flash business-approvals dashboard; /admin/banners renders the banners editor.
 *  Every other /admin* URL redirects to the shared ops console with ?project=flash.
 *  ADMIN_HOST keeps its legacy redirect/404 behavior. */
const clerk = clerkMiddleware();

const UNIFIED_ADMIN =
  process.env.NEXT_PUBLIC_SCALMART_ADMIN_URL?.replace(/\/+$/, "") ??
  "https://admin.ecommerce.scalmint.com/admin";

export default function proxy(request: NextRequest, event: NextFetchEvent) {
  const env = getEnv();
  const { pathname, hostname } = request.nextUrl;
  const isAdminPath = pathname === "/admin" || pathname.startsWith("/admin/");
  const legacyAdminHost = Boolean(env.adminHost) && hostname === env.adminHost;

  if (legacyAdminHost) {
    if (pathname === "/") return NextResponse.redirect(`${UNIFIED_ADMIN}?project=flash`);
    if (!isAdminHostAllowedPath(pathname)) {
      if (isAdminPath) return NextResponse.redirect(`${UNIFIED_ADMIN}?project=flash`);
      return new NextResponse(null, { status: 404 });
    }
  } else if (isAdminPath && !isLocalAdminPath(pathname)) {
    return NextResponse.redirect(`${UNIFIED_ADMIN}?project=flash`);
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
