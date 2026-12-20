import {
  AdminOverviewClient,
  type PlatformOverviewData,
} from "@/features/admin/components/AdminOverviewClient";
import { requireRole } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export const instant = false;

export default async function AdminDashboardPage() {
  const session = await requireRole("admin");
  const supabase = createSupabasePublicServerClient();

  const { data, error } = await supabase.rpc("get_admin_platform_overview", {
    p_start_date: null,
    p_end_date: null,
  });

  return (
    <AdminOverviewClient
      fullName={session.fullName}
      initialOverview={(data as PlatformOverviewData) ?? null}
      initialError={error?.message ?? null}
    />
  );
}
