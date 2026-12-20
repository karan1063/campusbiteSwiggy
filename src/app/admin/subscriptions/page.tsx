import {
  AdminSubscriptionsClient,
  type AdminSubListItem,
  type AdminSubOverview,
} from "@/features/admin/components/AdminSubscriptionsClient";
import { requireRole } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export const instant = false;

export default async function AdminSubscriptionsPage() {
  await requireRole("admin");
  const supabase = createSupabasePublicServerClient();

  const [overviewRes, listRes] = await Promise.all([
    supabase.rpc("get_admin_subscription_overview"),
    supabase.rpc("admin_list_subscriptions", {
      p_search: null,
      p_status: null,
      p_limit: 15,
      p_offset: 0,
    }),
  ]);

  const list = (listRes.data as {
    total: number;
    items: AdminSubListItem[];
  } | null) ?? { total: 0, items: [] };

  return (
    <AdminSubscriptionsClient
      overview={(overviewRes.data as AdminSubOverview) ?? null}
      initialTotal={list.total}
      initialItems={list.items}
      initialError={
        overviewRes.error?.message ?? listRes.error?.message ?? null
      }
    />
  );
}
