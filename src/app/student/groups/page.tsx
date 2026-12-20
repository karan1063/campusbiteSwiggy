import {
  StudentGroupsClient,
  type StudentGroupSummary,
} from "@/features/groups/components/StudentGroupsClient";
import { requireRole } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";
import type { PickupSlotRow, RestaurantRow } from "@/types/database";

export const instant = false;

export default async function StudentGroupsPage() {
  const session = await requireRole("student");
  const supabase = createSupabasePublicServerClient();

  const [groupsRes, restRes, slotsRes] = await Promise.all([
    supabase.rpc("get_student_groups", {
      p_student_id: session.userId,
    }),
    supabase
      .from("restaurants")
      .select("id, name, cuisine, is_active")
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("pickup_slots")
      .select("*")
      .eq("is_active", true)
      .order("pickup_date", { ascending: true })
      .order("start_time", { ascending: true }),
  ]);

  const availableSlots = ((slotsRes.data ?? []) as PickupSlotRow[]).filter(
    (s) => s.current_bookings < s.capacity
  );

  return (
    <StudentGroupsClient
      studentId={session.userId}
      fullName={session.fullName}
      email={session.email}
      initialGroups={(groupsRes.data ?? []) as StudentGroupSummary[]}
      restaurants={
        (restRes.data ?? []) as Pick<
          RestaurantRow,
          "id" | "name" | "cuisine" | "is_active"
        >[]
      }
      pickupSlots={availableSlots}
      initialError={
        groupsRes.error?.message ??
        restRes.error?.message ??
        slotsRes.error?.message ??
        null
      }
    />
  );
}
