import {
  AdminRestaurantsClient,
  type AdminRestaurantItem,
} from "@/features/admin/components/AdminRestaurantsClient";
import { requireRole } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export const instant = false;

export default async function AdminRestaurantsPage() {
  await requireRole("admin");
  const supabase = createSupabasePublicServerClient();

  const { data, error } = await supabase.rpc("admin_list_restaurants", {
    p_search: null,
    p_approval_status: null,
    p_limit: 10,
    p_offset: 0,
  });

  const result = (data as { total: number; items: AdminRestaurantItem[] } | null) ?? {
    total: 0,
    items: [],
  };

  return (
    <AdminRestaurantsClient
      initialTotal={result.total}
      initialItems={result.items}
      initialError={error?.message ?? null}
    />
  );
}
