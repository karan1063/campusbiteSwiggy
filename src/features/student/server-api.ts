import { createSupabasePublicServerClient } from "@/lib/supabase/server";
import type {
  FoodSearchItem,
  RecommendedMeal,
} from "@/features/student/api";
import type {
  MenuItemRow,
  NotificationRow,
  PickupSlotRow,
  RestaurantRow,
  StudentOrderSummary,
} from "@/types/database";

export async function fetchStudentOrdersServer(studentId: string): Promise<{
  orders: StudentOrderSummary[];
  error: string | null;
}> {
  try {
    const supabase = createSupabasePublicServerClient();
    const fullRes = await supabase.rpc("get_student_orders_full", {
      p_student_id: studentId,
    });

    if (!fullRes.error) {
      return {
        orders: (fullRes.data ?? []) as StudentOrderSummary[],
        error: null,
      };
    }

    // Fallback to Phase 5 get_student_orders if 004 migration hasn't been run yet
    const fallbackRes = await supabase.rpc("get_student_orders", {
      p_student_id: studentId,
    });

    if (!fallbackRes.error) {
      return {
        orders: (fallbackRes.data ?? []) as StudentOrderSummary[],
        error: null,
      };
    }

    return { orders: [], error: fallbackRes.error.message };
  } catch (err) {
    return {
      orders: [],
      error: err instanceof Error ? err.message : "Failed to load orders.",
    };
  }
}

export async function fetchStudentDashboardDataServer(studentId: string): Promise<{
  restaurants: RestaurantRow[];
  meals: RecommendedMeal[];
  slots: PickupSlotRow[];
  orders: StudentOrderSummary[];
  notifications: NotificationRow[];
  error: string | null;
}> {
  try {
    const supabase = createSupabasePublicServerClient();
    const [restRes, itemsRes, slotsRes, ordersRes, notifsRes] =
      await Promise.all([
        supabase
          .from("restaurants")
          .select("*")
          .order("is_active", { ascending: false })
          .order("name", { ascending: true }),
        supabase
          .from("menu_items")
          .select("*")
          .eq("is_available", true)
          .order("created_at", { ascending: false })
          .limit(24),
        supabase
          .from("pickup_slots")
          .select("*")
          .order("pickup_date", { ascending: true })
          .order("start_time", { ascending: true }),
        fetchStudentOrdersServer(studentId),
        supabase.rpc("get_student_notifications", { p_user_id: studentId }),
      ]);

    const restaurants = (restRes.data ?? []) as RestaurantRow[];
    const nameById = new Map<string, string>();
    for (const r of restaurants) {
      nameById.set(r.id, r.name);
    }

    const meals: RecommendedMeal[] = (
      (itemsRes.data ?? []) as MenuItemRow[]
    ).map((item) => ({
      ...item,
      restaurant_name: nameById.get(item.restaurant_id) ?? "Campus Kitchen",
    }));

    return {
      restaurants,
      meals,
      slots: (slotsRes.data ?? []) as PickupSlotRow[],
      orders: ordersRes.orders,
      notifications: notifsRes.error
        ? []
        : ((notifsRes.data ?? []) as NotificationRow[]),
      error: restRes.error?.message ?? slotsRes.error?.message ?? null,
    };
  } catch (err) {
    return {
      restaurants: [],
      meals: [],
      slots: [],
      orders: [],
      notifications: [],
      error:
        err instanceof Error ? err.message : "Failed to load dashboard data.",
    };
  }
}

export async function fetchRestaurantListDataServer(): Promise<{
  restaurants: RestaurantRow[];
  categoryMap: Record<string, string[]>;
  error: string | null;
}> {
  try {
    const supabase = createSupabasePublicServerClient();
    const [restRes, catRes] = await Promise.all([
      supabase
        .from("restaurants")
        .select("*")
        .order("is_active", { ascending: false })
        .order("name", { ascending: true }),
      supabase
        .from("menu_items")
        .select("restaurant_id, category")
        .eq("is_available", true),
    ]);

    const categoryMap: Record<string, string[]> = {};
    for (const row of (catRes.data ?? []) as Array<{
      restaurant_id: string;
      category: string;
    }>) {
      if (!categoryMap[row.restaurant_id]) {
        categoryMap[row.restaurant_id] = [];
      }
      if (!categoryMap[row.restaurant_id].includes(row.category)) {
        categoryMap[row.restaurant_id].push(row.category);
      }
    }

    return {
      restaurants: (restRes.data ?? []) as RestaurantRow[],
      categoryMap,
      error: restRes.error?.message ?? catRes.error?.message ?? null,
    };
  } catch (err) {
    return {
      restaurants: [],
      categoryMap: {},
      error:
        err instanceof Error ? err.message : "Failed to load restaurants.",
    };
  }
}

export async function fetchRestaurantMenuDataServer(
  restaurantId: string
): Promise<{
  restaurant: RestaurantRow | null;
  menuItems: MenuItemRow[];
  slots: PickupSlotRow[];
  error: string | null;
}> {
  try {
    const supabase = createSupabasePublicServerClient();
    const [restRes, itemsRes, slotsRes] = await Promise.all([
      supabase
        .from("restaurants")
        .select("*")
        .eq("id", restaurantId)
        .maybeSingle(),
      supabase
        .from("menu_items")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .eq("is_archived", false)
        .order("category", { ascending: true })
        .order("name", { ascending: true }),
      supabase
        .from("pickup_slots")
        .select("*")
        .order("pickup_date", { ascending: true })
        .order("start_time", { ascending: true }),
    ]);

    return {
      restaurant: (restRes.data as RestaurantRow | null) ?? null,
      menuItems: (itemsRes.data ?? []) as MenuItemRow[],
      slots: (slotsRes.data ?? []) as PickupSlotRow[],
      error:
        restRes.error?.message ??
        itemsRes.error?.message ??
        slotsRes.error?.message ??
        null,
    };
  } catch (err) {
    return {
      restaurant: null,
      menuItems: [],
      slots: [],
      error:
        err instanceof Error ? err.message : "Failed to load restaurant menu.",
    };
  }
}

export async function fetchFoodSearchInitialServer(
  initialQuery = "",
  initialCategory = "All",
  initialCuisine = "All"
): Promise<{
  items: FoodSearchItem[];
  totalCount: number;
  restaurants: RestaurantRow[];
  categories: string[];
  cuisines: string[];
  error: string | null;
}> {
  try {
    const supabase = createSupabasePublicServerClient();
    const [restRes, catRes] = await Promise.all([
      supabase.from("restaurants").select("*").order("name", { ascending: true }),
      supabase.from("menu_items").select("category"),
    ]);

    const restaurants = (restRes.data ?? []) as RestaurantRow[];
    const restMap = new Map(restaurants.map((r) => [r.id, r]));

    const cuisineSet = new Set<string>();
    for (const r of restaurants) {
      cuisineSet.add(r.cuisine ?? "Indian");
    }
    const cuisines = ["All", ...Array.from(cuisineSet).sort()];

    const catSet = new Set<string>();
    for (const row of (catRes.data ?? []) as Array<{ category: string }>) {
      catSet.add(row.category);
    }
    const categories = ["All", ...Array.from(catSet).sort()];

    let q = supabase
      .from("menu_items")
      .select("*", { count: "exact" })
      .eq("is_archived", false)
      .order("is_available", { ascending: false })
      .order("name", { ascending: true });

    if (initialCuisine !== "All") {
      const restIds = restaurants
        .filter((r) => (r.cuisine ?? "Indian") === initialCuisine)
        .map((r) => r.id);
      if (restIds.length > 0) {
        q = q.in("restaurant_id", restIds);
      } else {
        return {
          items: [],
          totalCount: 0,
          restaurants,
          categories,
          cuisines,
          error: null,
        };
      }
    }

    if (initialCategory !== "All") {
      q = q.eq("category", initialCategory);
    }

    const trimmed = initialQuery.trim();
    if (trimmed) {
      const matchingRestIds = restaurants
        .filter(
          (r) =>
            r.name.toLowerCase().includes(trimmed.toLowerCase()) ||
            (r.cuisine ?? "").toLowerCase().includes(trimmed.toLowerCase())
        )
        .map((r) => r.id);

      if (matchingRestIds.length > 0) {
        q = q.or(
          `name.ilike.%${trimmed}%,category.ilike.%${trimmed}%,restaurant_id.in.(${matchingRestIds.join(",")})`
        );
      } else {
        q = q.or(`name.ilike.%${trimmed}%,category.ilike.%${trimmed}%`);
      }
    }

    q = q.range(0, 23);
    const { data, count, error } = await q;

    const items: FoodSearchItem[] = ((data ?? []) as MenuItemRow[]).map(
      (item) => {
        const rest = restMap.get(item.restaurant_id);
        return {
          ...item,
          restaurant_name: rest?.name ?? "Campus Kitchen",
          restaurant_cuisine: rest?.cuisine ?? "Indian",
          restaurant_active: rest?.is_active ?? true,
        };
      }
    );

    return {
      items,
      totalCount: count ?? items.length,
      restaurants,
      categories,
      cuisines,
      error: error?.message ?? null,
    };
  } catch (err) {
    return {
      items: [],
      totalCount: 0,
      restaurants: [],
      categories: ["All"],
      cuisines: ["All"],
      error: err instanceof Error ? err.message : "Failed to load food catalog.",
    };
  }
}

export async function fetchPickupSlotsServer(): Promise<{
  slots: PickupSlotRow[];
  error: string | null;
}> {
  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase
      .from("pickup_slots")
      .select("*")
      .order("pickup_date", { ascending: true })
      .order("start_time", { ascending: true });

    if (error) {
      return { slots: [], error: error.message };
    }
    return { slots: (data ?? []) as PickupSlotRow[], error: null };
  } catch (err) {
    return {
      slots: [],
      error:
        err instanceof Error ? err.message : "Failed to load pickup slots.",
    };
  }
}
