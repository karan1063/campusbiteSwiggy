import {
  AdminOwnersClient,
  type AdminOwnerRecord,
  type AdminOwnerRestaurantOption,
} from "@/features/admin/components/AdminOwnersClient";
import { requireRole } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export const instant = false;

export default async function AdminOwnersPage() {
  await requireRole("admin");
  const supabase = createSupabasePublicServerClient();

  const [ownersRes, restRes] = await Promise.all([
    supabase.rpc("admin_list_owners", { p_search: null }),
    supabase
      .from("restaurants")
      .select("id, name, owner_id, approval_status")
      .order("name", { ascending: true }),
  ]);

  return (
    <AdminOwnersClient
      initialOwners={(ownersRes.data ?? []) as AdminOwnerRecord[]}
      restaurants={(restRes.data ?? []) as AdminOwnerRestaurantOption[]}
      initialError={ownersRes.error?.message ?? restRes.error?.message ?? null}
    />
  );
}
