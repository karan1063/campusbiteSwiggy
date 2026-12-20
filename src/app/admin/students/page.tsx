import {
  AdminStudentsClient,
  type AdminStudentItem,
} from "@/features/admin/components/AdminStudentsClient";
import { requireRole } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export const instant = false;

export default async function AdminStudentsPage() {
  await requireRole("admin");
  const supabase = createSupabasePublicServerClient();

  const { data, error } = await supabase.rpc("admin_list_students", {
    p_search: null,
    p_limit: 20,
    p_offset: 0,
  });

  const result = (data as { total: number; items: AdminStudentItem[] } | null) ?? {
    total: 0,
    items: [],
  };

  return (
    <AdminStudentsClient
      initialTotal={result.total}
      initialItems={result.items}
      initialError={error?.message ?? null}
    />
  );
}
