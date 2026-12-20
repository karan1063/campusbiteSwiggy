import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";
import type { MenuItemRow, RestaurantRow } from "@/types/database";

export type MealBreakKey =
  | "breakfast"
  | "lunch"
  | "snacks"
  | "evening_snacks"
  | "dinner";

interface MealCategorySpec {
  label: string;
  keywords: string[];
}

const MEAL_CONFIG: Record<
  MealBreakKey,
  {
    label: string;
    categories: MealCategorySpec[];
    mealKeywords: string[];
  }
> = {
  breakfast: {
    label: "Breakfast",
    categories: [
      { label: "Poha", keywords: ["poha", "upma"] },
      { label: "Idli", keywords: ["idli", "vada"] },
      { label: "Uttapam", keywords: ["uttapam", "dosa"] },
      { label: "Samosa", keywords: ["samosa"] },
      { label: "Kachori", keywords: ["kachori"] },
      { label: "Paratha", keywords: ["paratha"] },
      { label: "Sandwich", keywords: ["sandwich"] },
      { label: "Tea & Coffee", keywords: ["tea", "chai", "coffee"] },
    ],
    mealKeywords: [
      "poha",
      "upma",
      "idli",
      "uttapam",
      "dosa",
      "vada",
      "samosa",
      "kachori",
      "paratha",
      "sandwich",
      "tea",
      "chai",
      "coffee",
      "breakfast",
      "tiffin",
      "muffin",
      "croissant",
    ],
  },
  lunch: {
    label: "Lunch",
    categories: [
      { label: "Thali", keywords: ["thali"] },
      { label: "North Indian", keywords: ["north indian", "paneer", "dal", "chole", "rajma"] },
      { label: "South Indian", keywords: ["south indian", "dosa", "idli", "uttapam", "rice", "tiffin"] },
      { label: "Biryani", keywords: ["biryani", "pulao"] },
      { label: "Chinese", keywords: ["chinese", "noodles", "fried rice", "manchurian", "indo-asian"] },
      { label: "Meals", keywords: ["meal", "combo", "bowl", "thali"] },
      { label: "Roti & Sabzi", keywords: ["roti", "naan", "phulka", "sabzi", "curry", "paratha"] },
    ],
    mealKeywords: [
      "thali",
      "north indian",
      "south indian",
      "biryani",
      "chinese",
      "indo-asian",
      "meal",
      "combo",
      "bowl",
      "roti",
      "naan",
      "phulka",
      "sabzi",
      "dal",
      "paneer",
      "tiffin",
      "rice",
      "curry",
      "rajma",
      "chole",
    ],
  },
  snacks: {
    label: "Snacks",
    categories: [
      { label: "Burger", keywords: ["burger"] },
      { label: "Pizza", keywords: ["pizza"] },
      { label: "Momos", keywords: ["momo"] },
      { label: "Sandwich", keywords: ["sandwich"] },
      { label: "Fries", keywords: ["fries"] },
      { label: "Chaat", keywords: ["chaat", "pani puri", "bhel", "dahi puri", "tikki"] },
      { label: "Samosa", keywords: ["samosa"] },
      { label: "Rolls", keywords: ["roll", "wrap", "spring roll"] },
      { label: "Tea & Coffee", keywords: ["tea", "chai", "coffee"] },
    ],
    mealKeywords: [
      "burger",
      "pizza",
      "momo",
      "sandwich",
      "fries",
      "chaat",
      "pani puri",
      "bhel",
      "dahi puri",
      "tikki",
      "samosa",
      "roll",
      "wrap",
      "tea",
      "chai",
      "coffee",
      "pav bhaji",
      "vada pav",
      "nacho",
    ],
  },
  evening_snacks: {
    label: "Evening Snacks",
    categories: [
      { label: "Momos", keywords: ["momo"] },
      { label: "Maggi", keywords: ["maggi", "noodles"] },
      { label: "Burger", keywords: ["burger"] },
      { label: "Pizza", keywords: ["pizza"] },
      { label: "Chaat", keywords: ["chaat", "pani puri", "bhel", "tikki", "pav"] },
      { label: "Samosa", keywords: ["samosa"] },
      { label: "Kachori", keywords: ["kachori"] },
      { label: "Cold Coffee", keywords: ["cold coffee", "coffee", "shake"] },
    ],
    mealKeywords: [
      "momo",
      "maggi",
      "noodles",
      "burger",
      "pizza",
      "chaat",
      "pani puri",
      "bhel",
      "tikki",
      "samosa",
      "kachori",
      "cold coffee",
      "coffee",
      "shake",
      "fries",
      "vada pav",
      "misal",
    ],
  },
  dinner: {
    label: "Dinner",
    categories: [
      { label: "Thali", keywords: ["thali"] },
      { label: "Biryani", keywords: ["biryani"] },
      { label: "North Indian", keywords: ["north indian", "paneer", "dal", "tandoor", "chaap"] },
      { label: "South Indian", keywords: ["south indian", "dosa", "uttapam", "idli", "tiffin"] },
      { label: "Chinese", keywords: ["chinese", "noodles", "fried rice", "manchurian", "indo-asian"] },
      { label: "Roti & Sabzi", keywords: ["roti", "naan", "phulka", "sabzi", "curry", "paratha"] },
      { label: "Rice Meals", keywords: ["rice", "bowl", "dal", "khichdi", "meal"] },
    ],
    mealKeywords: [
      "thali",
      "biryani",
      "north indian",
      "south indian",
      "chinese",
      "indo-asian",
      "roti",
      "naan",
      "phulka",
      "sabzi",
      "rice",
      "bowl",
      "meal",
      "dal",
      "paneer",
      "tandoor",
      "pasta",
      "lasagna",
      "curry",
      "tiffin",
    ],
  },
};

function matchesAnyKeyword(haystack: string, keywords: string[]): boolean {
  const lower = haystack.toLowerCase();
  return keywords.some((kw) => lower.includes(kw));
}

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const rawMeal = (searchParams.get("meal") ?? "lunch").trim().toLowerCase();
  const meal: MealBreakKey =
    rawMeal in MEAL_CONFIG ? (rawMeal as MealBreakKey) : "lunch";
  const category = (searchParams.get("category") ?? "").trim();
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();

  try {
    const supabase = createSupabasePublicServerClient();
    const [restRes, itemsRes] = await Promise.all([
      supabase
        .from("restaurants")
        .select("*")
        .eq("is_active", true)
        .order("name", { ascending: true }),
      supabase
        .from("menu_items")
        .select("*")
        .eq("is_available", true)
        .order("name", { ascending: true }),
    ]);

    if (restRes.error) {
      return NextResponse.json(
        { error: restRes.error.message },
        { status: 500 }
      );
    }
    if (itemsRes.error) {
      return NextResponse.json(
        { error: itemsRes.error.message },
        { status: 500 }
      );
    }

    const restaurants = ((restRes.data ?? []) as Array<
      RestaurantRow & { approval_status?: string }
    >).filter((r) => !r.approval_status || r.approval_status === "approved");

    const restById = new Map(restaurants.map((r) => [r.id, r]));
    const config = MEAL_CONFIG[meal];

    // All available items belonging to active approved restaurants
    const activeItems = ((itemsRes.data ?? []) as MenuItemRow[]).filter(
      (item) => !item.is_archived && restById.has(item.restaurant_id)
    );

    // Filter items matching the selected meal break
    const mealItems = activeItems.filter((item) => {
      const rest = restById.get(item.restaurant_id);
      const haystack = `${item.name} ${item.category} ${item.description} ${rest?.cuisine ?? ""}`;
      return matchesAnyKeyword(haystack, config.mealKeywords);
    });

    // Compute category counts dynamically from real mealItems
    const categories = config.categories
      .map((spec) => {
        const count = mealItems.filter((item) => {
          const rest = restById.get(item.restaurant_id);
          const haystack = `${item.name} ${item.category} ${item.description} ${rest?.cuisine ?? ""}`;
          return matchesAnyKeyword(haystack, spec.keywords);
        }).length;
        return { label: spec.label, count };
      })
      .filter((c) => c.count > 0);

    // Apply selected category filter
    const selectedSpec = category
      ? config.categories.find(
          (c) => c.label.toLowerCase() === category.toLowerCase()
        )
      : undefined;

    let filteredItems = mealItems;
    if (selectedSpec) {
      filteredItems = filteredItems.filter((item) => {
        const rest = restById.get(item.restaurant_id);
        const haystack = `${item.name} ${item.category} ${item.description} ${rest?.cuisine ?? ""}`;
        return matchesAnyKeyword(haystack, selectedSpec.keywords);
      });
    } else if (category && category.toLowerCase() !== "all") {
      const catLower = category.toLowerCase();
      filteredItems = filteredItems.filter((item) => {
        const rest = restById.get(item.restaurant_id);
        const haystack = `${item.name} ${item.category} ${item.description} ${rest?.cuisine ?? ""}`.toLowerCase();
        return haystack.includes(catLower);
      });
    }

    // Apply search query across restaurant name, item name, category, cuisine
    if (q) {
      filteredItems = filteredItems.filter((item) => {
        const rest = restById.get(item.restaurant_id);
        const haystack = `${rest?.name ?? ""} ${rest?.cuisine ?? ""} ${item.name} ${item.category} ${item.description}`.toLowerCase();
        return haystack.includes(q);
      });
    }

    // Count matching items per restaurant; include only restaurants with >= 1 match
    const countByRest = new Map<string, number>();
    for (const item of filteredItems) {
      countByRest.set(
        item.restaurant_id,
        (countByRest.get(item.restaurant_id) ?? 0) + 1
      );
    }

    const matchingRestaurants = restaurants
      .filter((r) => (countByRest.get(r.id) ?? 0) > 0)
      .map((r) => ({
        ...r,
        matching_item_count: countByRest.get(r.id) ?? 0,
      }));

    const enrichedItems = filteredItems.slice(0, 24).map((item) => ({
      ...item,
      restaurant_name: restById.get(item.restaurant_id)?.name ?? "Campus Kitchen",
    }));

    return NextResponse.json({
      meal,
      mealLabel: config.label,
      categories,
      restaurants: matchingRestaurants,
      items: enrichedItems,
      totalRestaurants: matchingRestaurants.length,
      totalItems: filteredItems.length,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load break-time discovery.",
      },
      { status: 500 }
    );
  }
}
