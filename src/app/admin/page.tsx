import { redirect } from "next/navigation";

// The shared ops UI lives in the ecommerce admin dashboard, with a project
// switcher that scopes the same ops API to Flash. This route is kept only so
// existing bookmarks and the admin host keep working.
const DEFAULT_ADMIN_URL = "https://admin.ecommerce.scalmint.com/admin";

export const dynamic = "force-dynamic";

export default function AdminRedirect() {
  const base = (process.env.NEXT_PUBLIC_SCALMART_ADMIN_URL ?? DEFAULT_ADMIN_URL).replace(/\/+$/, "");
  redirect(`${base}?project=flash`);
}
