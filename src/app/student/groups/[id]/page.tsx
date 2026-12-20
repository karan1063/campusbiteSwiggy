import Link from "next/link";
import {
  GroupDetailClient,
  type GroupDetailData,
} from "@/features/groups/components/GroupDetailClient";
import { requireRole } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";
import type { MenuItemRow } from "@/types/database";

export const instant = false;

export default async function StudentGroupDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireRole("student");
  const { id } = await params;
  const supabase = createSupabasePublicServerClient();

  const { data: detailData, error } = await supabase.rpc(
    "get_group_order_detail",
    {
      p_group_id: id,
      p_student_id: session.userId,
    }
  );

  const detail = detailData as GroupDetailData | null;

  if (error || !detail) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-cb-warm-white px-4 text-center">
        <h1 className="text-xl font-bold text-cb-navy">
          Group Order Not Accessible
        </h1>
        <p className="mt-2 max-w-md text-sm text-cb-navy/75">
          {error?.message ??
            "You are not a member of this group order, or the group does not exist."}
        </p>
        <Link
          href="/student/groups"
          className="mt-4 rounded-xl bg-cb-orange px-5 py-2.5 text-sm font-semibold text-cb-white"
        >
          Back to Group Orders
        </Link>
      </div>
    );
  }

  const { data: menuData } = await supabase
    .from("menu_items")
    .select("*")
    .eq("restaurant_id", detail.restaurant.id)
    .order("category", { ascending: true })
    .order("name", { ascending: true });

  return (
    <GroupDetailClient
      studentId={session.userId}
      fullName={session.fullName}
      email={session.email}
      initialDetail={detail}
      menuItems={(menuData ?? []) as MenuItemRow[]}
    />
  );
}
