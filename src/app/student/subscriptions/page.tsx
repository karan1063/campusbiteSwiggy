import { StudentSubscriptionsClient } from "@/features/subscriptions/components/StudentSubscriptionsClient";
import { requireRole } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";
import type {
  PickupSlotRow,
  StudentSubscriptionFull,
  SubscriptionPlanRow,
} from "@/types/database";

export const instant = false;

export default async function StudentSubscriptionsPage() {
  const session = await requireRole("student");
  const supabase = createSupabasePublicServerClient();

  const [plansRes, subsRes, slotsRes] = await Promise.all([
    supabase.rpc("get_available_subscription_plans"),
    supabase.rpc("get_student_subscriptions_full", {
      p_student_id: session.userId,
    }),
    supabase
      .from("pickup_slots")
      .select("*")
      .order("pickup_date", { ascending: true })
      .order("start_time", { ascending: true }),
  ]);

  return (
    <StudentSubscriptionsClient
      initialPlans={(plansRes.data ?? []) as SubscriptionPlanRow[]}
      initialSubscriptions={(subsRes.data ?? []) as StudentSubscriptionFull[]}
      initialSlots={(slotsRes.data ?? []) as PickupSlotRow[]}
      initialError={plansRes.error?.message ?? subsRes.error?.message ?? null}
    />
  );
}
