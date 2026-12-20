import { Suspense, type ReactNode } from "react";
import { AdminShell } from "@/features/admin/components/AdminShell";
import { requireRole } from "@/lib/auth/session";

async function AdminProtectedShell({ children }: { children: ReactNode }) {
  const session = await requireRole("admin");

  return (
    <AdminShell adminName={session.fullName} adminEmail={session.email}>
      {children}
    </AdminShell>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <AdminProtectedShell>{children}</AdminProtectedShell>
    </Suspense>
  );
}
