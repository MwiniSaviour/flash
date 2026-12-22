import { redirect } from "next/navigation";

// The Flash dashboard opens on the business approvals queue. Other admin
// sections still live in the shared ops console.
export const dynamic = "force-dynamic";

export default function AdminRedirect() {
  redirect("/admin/approvals");
}
