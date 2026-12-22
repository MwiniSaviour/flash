export function isPromoAdminPath(pathname: string): boolean {
  return pathname === "/admin/banners" || pathname.startsWith("/admin/banners/");
}

export function isAdminHostAllowedPath(pathname: string): boolean {
  return (
    pathname.startsWith("/sign-in") ||
    pathname.startsWith("/api/webhooks") ||
    isPromoAdminPath(pathname)
  );
}
