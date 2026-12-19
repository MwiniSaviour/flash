import { redirect } from "next/navigation";

// Fallback for environments that bypass the proxy: the shared ops UI lives in the
// ecommerce admin dashboard, where most feeds scope to Flash but stores are shared.
const DEFAULT_ADMIN_URL = "https://admin.ecommerce.scalmint.com/admin";

export const dynamic = "force-dynamic";

export default function AdminRedirect() {
  const base = (process.env.NEXT_PUBLIC_SCALMART_ADMIN_URL ?? DEFAULT_ADMIN_URL).replace(/\/+$/, "");
  redirect(`${base}?project=flash`);
}
