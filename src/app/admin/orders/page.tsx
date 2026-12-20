import {
  AdminOrdersClient,
  type UnifiedOrderItem,
} from "@/features/admin/components/AdminOrdersClient";
import { requireRole } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export const instant = false;

export default async function AdminOrdersPage() {
  await requireRole("admin");
  const supabase = createSupabasePublicServerClient();

  const [ordersRes, restRes] = await Promise.all([
    supabase.rpc("admin_list_unified_orders", {
      p_kind: "all",
      p_restaurant_id: null,
      p_status: null,
      p_payment_status: null,
      p_start_date: null,
      p_end_date: null,
      p_limit: 15,
      p_offset: 0,
    }),
    supabase.from("restaurants").select("id, name").order("name", { ascending: true }),
  ]);

  const result = (ordersRes.data as {
    total: number;
    items: UnifiedOrderItem[];
  } | null) ?? { total: 0, items: [] };

  return (
    <AdminOrdersClient
      initialTotal={result.total}
      initialItems={result.items}
      restaurants={(restRes.data ?? []) as { id: string; name: string }[]}
      initialError={ordersRes.error?.message ?? restRes.error?.message ?? null}
    />
  );
}
