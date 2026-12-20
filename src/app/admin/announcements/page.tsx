import { AdminAnnouncementsClient } from "@/features/admin/components/AdminAnnouncementsClient";
import { AdminShell } from "@/features/admin/components/AdminShell";
import { requireRole } from "@/lib/auth/session";

export const instant = false;

export default async function AdminAnnouncementsPage() {
  const session = await requireRole("admin");

  return (
    <AdminShell adminName={session.fullName} adminEmail={session.email}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-cb-navy">
            Admin Announcements
          </h1>
          <p className="text-xs text-cb-navy/65">
            Broadcast targeted in-app announcements across Students, Restaurant
            Owners, Delivery Partners, and Admins.
          </p>
        </div>
        <AdminAnnouncementsClient />
      </div>
    </AdminShell>
  );
}
