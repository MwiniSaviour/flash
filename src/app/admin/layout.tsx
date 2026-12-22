// Flash hosts only the data-bound admin views (business approvals and sidebar
// banners). Other /admin/* URLs redirect to the shared ScalMart ops console.
export const dynamic = "force-dynamic";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
