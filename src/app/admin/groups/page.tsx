import {
  AdminGroupsClient,
  type AdminGroupsOverview,
} from "@/features/groups/components/AdminGroupsClient";
import { requireRole } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export const instant = false;

export default async function AdminGroupsPage() {
  await requireRole("admin");
  const supabase = createSupabasePublicServerClient();

  const [overviewRes, restRes] = await Promise.all([
    supabase.rpc("get_admin_group_orders_overview", {
      p_restaurant_id: null,
      p_status: null,
      p_date: null,
    }),
    supabase.from("restaurants").select("id, name").order("name", { ascending: true }),
  ]);

  return (
    <AdminGroupsClient
      initialOverview={(overviewRes.data as AdminGroupsOverview) ?? null}
      restaurants={(restRes.data ?? []) as { id: string; name: string }[]}
      initialError={overviewRes.error?.message ?? restRes.error?.message ?? null}
    />
  );
}
