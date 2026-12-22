export function isPromoAdminPath(pathname: string): boolean {
  return pathname === "/admin/banners" || pathname.startsWith("/admin/banners/");
}

export function isBusinessApprovalsPath(pathname: string): boolean {
  return (
    pathname === "/admin" ||
    pathname === "/admin/" ||
    pathname === "/admin/approvals" ||
    pathname.startsWith("/admin/approvals/")
  );
}

export function isLocalAdminPath(pathname: string): boolean {
  return isPromoAdminPath(pathname) || isBusinessApprovalsPath(pathname);
}

export function isAdminHostAllowedPath(pathname: string): boolean {
  return (
    pathname.startsWith("/sign-in") ||
    pathname.startsWith("/api/webhooks") ||
    isPromoAdminPath(pathname)
  );
}
