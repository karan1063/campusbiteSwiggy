import { AdminFinanceClient } from "@/features/admin/components/AdminFinanceClient";
import { AdminShell } from "@/features/admin/components/AdminShell";
import { requireRole } from "@/lib/auth/session";

export const instant = false;

export default async function AdminFinancePage() {
  const session = await requireRole("admin");

  return (
    <AdminShell adminName={session.fullName} adminEmail={session.email}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-cb-navy">
            Business &amp; Financial Management
          </h1>
          <p className="text-xs text-cb-navy/65">
            Track gross order value, commissions, settlements, refunds, and
            auditable ledger entries.
          </p>
        </div>
        <AdminFinanceClient />
      </div>
    </AdminShell>
  );
}
