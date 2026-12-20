import {
  RestaurantGroupsClient,
  type GroupDiscountRuleRow,
  type RestaurantGroupOrderItem,
} from "@/features/groups/components/RestaurantGroupsClient";
import { requireRole } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export const instant = false;

export default async function RestaurantGroupsPage() {
  const session = await requireRole("restaurant");
  const supabase = createSupabasePublicServerClient();

  const [ordersRes, restRes] = await Promise.all([
    supabase.rpc("get_restaurant_group_orders", {
      p_owner_id: session.userId,
    }),
    supabase
      .from("restaurants")
      .select("id, name, is_active")
      .eq("owner_id", session.userId)
      .order("name", { ascending: true }),
  ]);

  const restaurants = (restRes.data ?? []) as {
    id: string;
    name: string;
    is_active: boolean;
  }[];
  const restaurantIds = restaurants.map((r) => r.id);

  let discountRules: GroupDiscountRuleRow[] = [];
  if (restaurantIds.length > 0) {
    const rulesRes = await supabase
      .from("group_discount_rules")
      .select("*")
      .in("restaurant_id", restaurantIds)
      .order("min_meals", { ascending: true });
    discountRules = (rulesRes.data ?? []) as GroupDiscountRuleRow[];
  }

  return (
    <RestaurantGroupsClient
      initialGroupOrders={
        (ordersRes.data ?? []) as RestaurantGroupOrderItem[]
      }
      restaurants={restaurants}
      initialDiscountRules={discountRules}
      initialError={ordersRes.error?.message ?? restRes.error?.message ?? null}
    />
  );
}
