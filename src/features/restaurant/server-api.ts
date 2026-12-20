import { createSupabasePublicServerClient } from "@/lib/supabase/server";
import type {
  MenuItemRow,
  RestaurantOrderItem,
  RestaurantRow,
} from "@/types/database";

export async function fetchRestaurantDashboardServer(ownerId: string): Promise<{
  restaurant: RestaurantRow | null;
  orders: RestaurantOrderItem[];
  error: string | null;
}> {
  try {
    const supabase = createSupabasePublicServerClient();
    const [restRes, ordersRes] = await Promise.all([
      supabase.rpc("get_restaurant_by_owner", { p_owner_id: ownerId }),
      supabase.rpc("get_restaurant_orders", { p_owner_id: ownerId }),
    ]);

    if (restRes.error) {
      return {
        restaurant: null,
        orders: [],
        error: restRes.error.message,
      };
    }

    return {
      restaurant: (restRes.data as RestaurantRow | null) ?? null,
      orders: (ordersRes.data ?? []) as RestaurantOrderItem[],
      error: ordersRes.error?.message ?? null,
    };
  } catch (err) {
    return {
      restaurant: null,
      orders: [],
      error:
        err instanceof Error
          ? err.message
          : "Failed to load restaurant dashboard data.",
    };
  }
}

export async function fetchRestaurantMenuManageServer(
  ownerId: string,
  requestedRestaurantId?: string
): Promise<{
  restaurants: RestaurantRow[];
  selectedRestaurantId: string | null;
  menuItems: MenuItemRow[];
  error: string | null;
}> {
  try {
    const supabase = createSupabasePublicServerClient();
    const restRes = await supabase.rpc("get_owner_restaurants", {
      p_owner_id: ownerId,
    });

    if (restRes.error) {
      return {
        restaurants: [],
        selectedRestaurantId: null,
        menuItems: [],
        error: restRes.error.message,
      };
    }

    const restaurants = (restRes.data ?? []) as RestaurantRow[];
    if (restaurants.length === 0) {
      return {
        restaurants: [],
        selectedRestaurantId: null,
        menuItems: [],
        error: null,
      };
    }

    const selected =
      restaurants.find((r) => r.id === requestedRestaurantId) ?? restaurants[0];

    const itemsRes = await supabase.rpc(
      "get_restaurant_menu_items_for_owner",
      {
        p_owner_id: ownerId,
        p_restaurant_id: selected.id,
      }
    );

    return {
      restaurants,
      selectedRestaurantId: selected.id,
      menuItems: (itemsRes.data ?? []) as MenuItemRow[],
      error: itemsRes.error?.message ?? null,
    };
  } catch (err) {
    return {
      restaurants: [],
      selectedRestaurantId: null,
      menuItems: [],
      error:
        err instanceof Error ? err.message : "Failed to load menu catalog.",
    };
  }
}
