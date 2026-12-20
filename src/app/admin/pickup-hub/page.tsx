import {
  AdminPickupHubClient,
  type PickupHubDashboardData,
} from "@/features/pickup/components/AdminPickupHubClient";
import { requireRole } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export const instant = false;

export default async function AdminPickupHubPage() {
  await requireRole("admin");
  const supabase = createSupabasePublicServerClient();

  const [hubRes, restRes] = await Promise.all([
    supabase.rpc("get_pickup_hub_dashboard", {
      p_date: null,
      p_restaurant_id: null,
      p_slot_id: null,
      p_status: null,
      p_pass_type: null,
    }),
    supabase.from("restaurants").select("id, name").order("name", { ascending: true }),
  ]);

  return (
    <AdminPickupHubClient
      initialDashboard={(hubRes.data as PickupHubDashboardData) ?? null}
      restaurants={(restRes.data ?? []) as { id: string; name: string }[]}
      initialError={hubRes.error?.message ?? restRes.error?.message ?? null}
    />
  );
}
