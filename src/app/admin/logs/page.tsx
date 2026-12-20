import {
  AdminLogsClient,
  type AdminActivityLogItem,
} from "@/features/admin/components/AdminLogsClient";
import { requireRole } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export const instant = false;

export default async function AdminLogsPage() {
  await requireRole("admin");
  const supabase = createSupabasePublicServerClient();

  const { data, error } = await supabase.rpc("admin_list_activity_logs", {
    p_action: null,
    p_limit: 25,
    p_offset: 0,
  });

  const result = (data as {
    total: number;
    items: AdminActivityLogItem[];
  } | null) ?? { total: 0, items: [] };

  return (
    <AdminLogsClient
      initialTotal={result.total}
      initialItems={result.items}
      initialError={error?.message ?? null}
    />
  );
}
