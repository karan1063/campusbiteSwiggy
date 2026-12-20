import { AdminOffersClient } from "@/features/admin/components/AdminOffersClient";
import { AdminShell } from "@/features/admin/components/AdminShell";
import { requireRole } from "@/lib/auth/session";

export const instant = false;

export default async function AdminOffersPage() {
  const session = await requireRole("admin");

  return (
    <AdminShell adminName={session.fullName} adminEmail={session.email}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-cb-navy">
            Campaigns, Loyalty &amp; Financial Audit
          </h1>
          <p className="text-xs text-cb-navy/65">
            Manage platform-wide offers, track funding attribution, reward
            liabilities, referrals, and coupon abuse.
          </p>
        </div>
        <AdminOffersClient />
      </div>
    </AdminShell>
  );
}
