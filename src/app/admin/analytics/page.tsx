import {
  AdminAnalyticsClient,
  type AdminAnalyticsData,
} from "@/features/admin/components/AdminAnalyticsClient";
import { requireRole } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export const instant = false;

export default async function AdminAnalyticsPage() {
  await requireRole("admin");
  const supabase = createSupabasePublicServerClient();

  const { data, error } = await supabase.rpc("admin_get_analytics", {
    p_start_date: null,
    p_end_date: null,
  });

  return (
    <AdminAnalyticsClient
      initialAnalytics={(data as AdminAnalyticsData) ?? null}
      initialError={error?.message ?? null}
    />
  );
}
