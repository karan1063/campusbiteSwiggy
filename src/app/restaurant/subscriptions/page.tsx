import { RestaurantSubscriptionsClient } from "@/features/subscriptions/components/RestaurantSubscriptionsClient";
import { fetchRestaurantMenuManageServer } from "@/features/restaurant/server-api";
import { requireRole } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";
import type { SubscriptionPlanRow } from "@/types/database";
import type { RestaurantSubSummary } from "@/features/subscriptions/components/RestaurantSubscriptionsClient";

export const instant = false;

export default async function RestaurantSubscriptionsPage() {
  const session = await requireRole("restaurant");
  const { restaurants, selectedRestaurantId, error } =
    await fetchRestaurantMenuManageServer(session.userId);

  let initialPlans: SubscriptionPlanRow[] = [];
  let initialSummary: RestaurantSubSummary | null = null;
  let subError = error;

  if (selectedRestaurantId) {
    const supabase = createSupabasePublicServerClient();
    const [plansRes, summaryRes] = await Promise.all([
      supabase.rpc("get_owner_subscription_plans", {
        p_owner_id: session.userId,
        p_restaurant_id: selectedRestaurantId,
      }),
      supabase.rpc("get_restaurant_subscription_summary", {
        p_owner_id: session.userId,
        p_restaurant_id: selectedRestaurantId,
      }),
    ]);
    initialPlans = (plansRes.data ?? []) as SubscriptionPlanRow[];
    initialSummary = (summaryRes.data as RestaurantSubSummary) ?? null;
    subError =
      subError ?? plansRes.error?.message ?? summaryRes.error?.message ?? null;
  }

  return (
    <RestaurantSubscriptionsClient
      restaurants={restaurants}
      initialRestaurantId={selectedRestaurantId}
      initialPlans={initialPlans}
      initialSummary={initialSummary}
      initialError={subError}
    />
  );
}
