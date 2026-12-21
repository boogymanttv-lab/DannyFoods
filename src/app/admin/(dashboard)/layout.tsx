import { getSession } from "@/lib/auth";
import { AdminShell } from "@/components/admin/AdminShell";
import { redirect } from "next/navigation";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  return (
    <AdminShell adminName={session?.name ?? "Admin"} role={session?.role ?? "owner"}>
      {children}
    </AdminShell>
  );
}
