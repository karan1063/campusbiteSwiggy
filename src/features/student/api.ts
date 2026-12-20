import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type {
  MenuItemRow,
  PickupSlotRow,
  RestaurantRow,
} from "@/types/database";

export interface RecommendedMeal extends MenuItemRow {
  restaurant_name: string;
}

export async function fetchRestaurants(): Promise<RestaurantRow[]> {
  const supabase = getSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("restaurants")
    .select("*")
    .order("is_active", { ascending: false })
    .order("name", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }
  return (data ?? []) as RestaurantRow[];
}

export async function fetchRestaurantById(
  id: string
): Promise<RestaurantRow | null> {
  const supabase = getSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("restaurants")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }
  return (data as RestaurantRow | null) ?? null;
}

export async function fetchMenuItemsByRestaurant(
  restaurantId: string
): Promise<MenuItemRow[]> {
  const supabase = getSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("menu_items")
    .select("*")
    .eq("restaurant_id", restaurantId)
    .eq("is_archived", false)
    .order("category", { ascending: true })
    .order("name", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }
  return (data ?? []) as MenuItemRow[];
}

export async function fetchRestaurantCategoryMap(): Promise<
  Record<string, string[]>
> {
  const supabase = getSupabaseBrowserClient();
  const { data, error } = await supabase
    .from("menu_items")
    .select("restaurant_id, category")
    .eq("is_available", true);

  if (error) {
    throw new Error(error.message);
  }

  const map: Record<string, string[]> = {};
  for (const row of (data ?? []) as Array<{
    restaurant_id: string;
    category: string;
  }>) {
    if (!map[row.restaurant_id]) {
      map[row.restaurant_id] = [];
    }
    if (!map[row.restaurant_id].includes(row.category)) {
      map[row.restaurant_id].push(row.category);
    }
  }
  return map;
}

export async function fetchRecommendedMeals(
  limit = 6
): Promise<RecommendedMeal[]> {
  const supabase = getSupabaseBrowserClient();
  const [{ data: items, error: itemsError }, { data: restaurants, error: restError }] =
    await Promise.all([
      supabase
        .from("menu_items")
        .select("*")
        .eq("is_available", true)
        .order("price", { ascending: true })
        .limit(limit),
      supabase.from("restaurants").select("id, name"),
    ]);

  if (itemsError) throw new Error(itemsError.message);
  if (restError) throw new Error(restError.message);

  const nameById = new Map<string, string>();
  for (const r of (restaurants ?? []) as Array<{ id: string; name: string }>) {
    nameById.set(r.id, r.name);
  }

  return ((items ?? []) as MenuItemRow[]).map((item) => ({
    ...item,
    restaurant_name: nameById.get(item.restaurant_id) ?? "Campus Kitchen",
  }));
}

export async function fetchPickupSlots(): Promise<PickupSlotRow[]> {
  const supabase = getSupabaseBrowserClient();
  const todayIso = new Date().toISOString().slice(0, 10);
  const { data, error } = await supabase
    .from("pickup_slots")
    .select("*")
    .eq("is_active", true)
    .gte("pickup_date", todayIso)
    .order("pickup_date", { ascending: true })
    .order("start_time", { ascending: true });

  if (error) {
    throw new Error(error.message);
  }
  return (data ?? []) as PickupSlotRow[];
}

export interface FoodSearchFilters {
  query: string;
  cuisine: string;
  category: string;
  restaurantId: string;
  priceRange: "all" | "under_100" | "100_180" | "over_180";
  availableOnly: boolean;
  page: number;
  pageSize: number;
}

export interface FoodSearchItem extends MenuItemRow {
  restaurant_name: string;
  restaurant_cuisine: string;
  restaurant_active: boolean;
}

export async function searchMarketplaceFood(filters: FoodSearchFilters): Promise<{
  items: FoodSearchItem[];
  totalCount: number;
}> {
  const supabase = getSupabaseBrowserClient();

  // Fetch matching restaurants if query or cuisine filter is active
  const { data: allRestaurants, error: restErr } = await supabase
    .from("restaurants")
    .select("id, name, cuisine, is_active");
  if (restErr) throw new Error(restErr.message);

  const restList = (allRestaurants ?? []) as Array<{
    id: string;
    name: string;
    cuisine?: string;
    is_active: boolean;
  }>;
  const restMap = new Map(restList.map((r) => [r.id, r]));

  let allowedRestaurantIds: string[] | null = null;
  if (filters.restaurantId !== "all") {
    allowedRestaurantIds = [filters.restaurantId];
  } else if (filters.cuisine !== "All") {
    allowedRestaurantIds = restList
      .filter((r) => (r.cuisine ?? "Indian") === filters.cuisine)
      .map((r) => r.id);
    if (allowedRestaurantIds.length === 0) {
      return { items: [], totalCount: 0 };
    }
  }

  let q = supabase
    .from("menu_items")
    .select("*", { count: "exact" })
    .eq("is_archived", false)
    .order("is_available", { ascending: false })
    .order("name", { ascending: true });

  if (allowedRestaurantIds) {
    q = q.in("restaurant_id", allowedRestaurantIds);
  }

  if (filters.category !== "All") {
    q = q.eq("category", filters.category);
  }

  if (filters.availableOnly) {
    q = q.eq("is_available", true);
  }

  if (filters.priceRange === "under_100") {
    q = q.lt("price", 100);
  } else if (filters.priceRange === "100_180") {
    q = q.gte("price", 100).lte("price", 180);
  } else if (filters.priceRange === "over_180") {
    q = q.gt("price", 180);
  }

  const trimmed = filters.query.trim();
  if (trimmed) {
    const matchingRestIds = restList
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

  const from = (filters.page - 1) * filters.pageSize;
  const to = from + filters.pageSize - 1;
  q = q.range(from, to);

  const { data, count, error } = await q;
  if (error) throw new Error(error.message);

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

  return { items, totalCount: count ?? items.length };
}
