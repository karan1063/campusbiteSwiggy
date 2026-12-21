import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { matchCatalogueItem } from "@/lib/food-catalogue";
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
    includeKeywords: string[];
    excludeKeywords: string[];
  }
> = {
  breakfast: {
    label: "Breakfast",
    categories: [
      { label: "Poha", keywords: ["poha", "upma"] },
      { label: "Idli", keywords: ["idli", "medu vada", "vada"] },
      { label: "Uttapam", keywords: ["uttapam", "masala dosa", "plain dosa"] },
      { label: "Paratha", keywords: ["paratha"] },
      { label: "Sandwich", keywords: ["sandwich", "toastie", "toast"] },
      { label: "Kachori", keywords: ["kachori"] },
      { label: "Tea & Coffee", keywords: ["filter coffee", "masala chai"] },
    ],
    includeKeywords: [
      "poha",
      "upma",
      "idli",
      "uttapam",
      "medu vada",
      "masala dosa",
      "plain dosa",
      "aloo paratha",
      "gobhi paratha",
      "paneer paratha",
      "methi paratha",
      "sandwich",
      "toastie",
      "bread butter",
      "kachori",
      "breakfast",
      "omelette",
    ],
    excludeKeywords: [
      "pizza",
      "burger",
      "biryani",
      "manchurian",
      "lasagna",
      "pasta",
      "noodles",
      "fried rice",
      "brownie",
      "sundae",
      "cake",
      "milkshake",
      "ice cream",
      "thali",
      "tandoori",
      "momo",
      "bakery",
      "croissant",
      "muffin",
      "chaat",
      "aloo tikki chaat",
    ],
  },
  lunch: {
    label: "Lunch",
    categories: [
      { label: "Thali", keywords: ["thali"] },
      { label: "North Indian", keywords: ["paneer", "dal makhani", "dal tadka", "rajma", "chole", "sabzi", "kadai"] },
      { label: "South Indian", keywords: ["dosa", "idli", "uttapam", "curd rice", "lemon rice", "tiffin"] },
      { label: "Biryani", keywords: ["biryani", "pulao"] },
      { label: "Chinese", keywords: ["fried rice", "hakka noodles", "noodles", "manchurian"] },
      { label: "Meals", keywords: ["rice bowl", "rajma chawal", "chole bhature", "meal", "burrito bowl"] },
      { label: "Roti & Sabzi", keywords: ["roti", "naan", "phulka", "sabzi", "paratha"] },
    ],
    includeKeywords: [
      "thali",
      "biryani",
      "pulao",
      "paneer",
      "dal makhani",
      "dal tadka",
      "rajma",
      "chole",
      "sabzi",
      "roti",
      "naan",
      "phulka",
      "rice bowl",
      "fried rice",
      "curd rice",
      "lemon rice",
      "dosa",
      "uttapam",
      "burrito bowl",
      "baati",
      "luchi",
    ],
    excludeKeywords: [
      "pizza",
      "burger",
      "sandwich",
      "toastie",
      "wrap",
      "taco",
      "quesadilla",
      "pasta",
      "lasagna",
      "garlic bread",
      "momo",
      "poha",
      "upma",
      "ice cream",
      "sundae",
      "brownie",
      "cake",
      "milkshake",
      "cold coffee",
      "pani puri",
      "bhel puri",
      "samosa",
      "fries",
      "kachori",
      "chaat",
      "aloo tikki chaat",
    ],
  },
  snacks: {
    label: "Snacks",
    categories: [
      { label: "Burger", keywords: ["burger"] },
      { label: "Pizza", keywords: ["pizza"] },
      { label: "Momos", keywords: ["momo"] },
      { label: "Sandwich", keywords: ["sandwich", "toastie"] },
      { label: "Fries", keywords: ["fries"] },
      { label: "Chaat", keywords: ["chaat", "pani puri", "bhel", "dahi puri", "tikki", "pav bhaji", "vada pav"] },
      { label: "Samosa", keywords: ["samosa"] },
      { label: "Rolls", keywords: ["roll", "wrap", "taco", "quesadilla"] },
    ],
    includeKeywords: [
      "burger",
      "pizza",
      "momo",
      "sandwich",
      "toastie",
      "fries",
      "chaat",
      "pani puri",
      "bhel",
      "dahi puri",
      "tikki",
      "samosa",
      "roll",
      "wrap",
      "taco",
      "quesadilla",
      "pav bhaji",
      "vada pav",
      "garlic bread",
      "nacho",
      "spring roll",
    ],
    excludeKeywords: [
      "thali",
      "biryani",
      "dal baati",
      "luchi",
      "khichdi",
      "paratha",
      "dal makhani",
      "dal tadka",
      "kadai",
      "roti",
      "naan",
      "phulka",
      "sabzi",
      "curd rice",
      "lemon rice",
      "poha",
      "idli",
      "uttapam",
      "dosa",
      "aloo tikki chaat",
    ],
  },
  evening_snacks: {
    label: "Evening Snacks",
    categories: [
      { label: "Momos", keywords: ["momo"] },
      { label: "Maggi", keywords: ["maggi", "noodles"] },
      { label: "Burger", keywords: ["burger"] },
      { label: "Pizza", keywords: ["pizza"] },
      { label: "Chaat", keywords: ["chaat", "pani puri", "bhel", "tikki", "misal", "vada pav", "pav bhaji"] },
      { label: "Samosa", keywords: ["samosa"] },
      { label: "Kachori", keywords: ["kachori"] },
      { label: "Cold Coffee", keywords: ["cold coffee", "shake", "iced"] },
    ],
    includeKeywords: [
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
      "vada pav",
      "misal",
      "fries",
      "pav bhaji",
    ],
    excludeKeywords: [
      "thali",
      "biryani",
      "dal baati",
      "luchi",
      "khichdi",
      "paratha",
      "dal",
      "roti",
      "naan",
      "phulka",
      "sabzi",
      "paneer",
      "poha",
      "idli",
      "uttapam",
      "dosa",
    ],
  },
  dinner: {
    label: "Dinner",
    categories: [
      { label: "Thali", keywords: ["thali"] },
      { label: "Biryani", keywords: ["biryani"] },
      { label: "North Indian", keywords: ["paneer", "dal makhani", "tandoori", "chaap", "kadai", "korma"] },
      { label: "South Indian", keywords: ["dosa", "uttapam", "idli", "tiffin"] },
      { label: "Chinese", keywords: ["noodles", "fried rice", "manchurian"] },
      { label: "Roti & Sabzi", keywords: ["roti", "naan", "phulka", "sabzi", "paratha"] },
      { label: "Rice Meals", keywords: ["rice bowl", "curd rice", "lemon rice", "rajma chawal", "chole chawal", "dal rice", "sambar rice", "jeera rice"] },
      { label: "Italian", keywords: ["lasagna", "pasta"] },
    ],
    includeKeywords: [
      "thali",
      "biryani",
      "paneer",
      "dal makhani",
      "dal tadka",
      "tandoori",
      "chaap",
      "kadai",
      "roti",
      "naan",
      "phulka",
      "sabzi",
      "rice bowl",
      "fried rice",
      "hakka noodles",
      "manchurian",
      "lasagna",
      "pasta",
      "dosa",
      "uttapam",
      "baati",
      "paratha",
    ],
    excludeKeywords: [
      "ice cream",
      "sundae",
      "brownie",
      "cake",
      "milkshake",
      "cold coffee",
      "pani puri",
      "bhel puri",
      "poha",
      "upma",
      "idli",
      "sandwich",
      "burger",
      "pizza",
      "samosa",
      "kachori",
      "fries",
      "chaat",
      "croissant",
      "muffin",
    ],
  },
};

function matchesAnyKeyword(haystack: string, keywords: string[]): boolean {
  const lower = haystack.toLowerCase();
  return keywords.some((kw) => lower.includes(kw));
}

function prioritizeUniqueNames(items: MenuItemRow[]): MenuItemRow[] {
  const seenNames = new Set<string>();
  const uniqueFirst: MenuItemRow[] = [];
  const duplicates: MenuItemRow[] = [];
  for (const item of items) {
    const key = item.name.trim().toLowerCase();
    if (!seenNames.has(key)) {
      seenNames.add(key);
      uniqueFirst.push(item);
    } else {
      duplicates.push(item);
    }
  }
  return [...uniqueFirst, ...duplicates];
}

function interleaveByCategories(
  items: MenuItemRow[],
  categorySpecs: MealCategorySpec[]
): MenuItemRow[] {
  if (items.length <= 1 || categorySpecs.length === 0) return items;

  const buckets: MenuItemRow[][] = categorySpecs.map(() => []);
  const leftovers: MenuItemRow[] = [];

  for (const item of items) {
    const dishText = `${item.name} ${item.category} ${item.description}`;
    const idx = categorySpecs.findIndex((spec) =>
      matchesAnyKeyword(dishText, spec.keywords)
    );
    if (idx >= 0) {
      buckets[idx].push(item);
    } else {
      leftovers.push(item);
    }
  }

  // Within each bucket, prioritize distinct dish names first so identical items don't cluster
  const orderedBuckets = buckets.map((bucket) => prioritizeUniqueNames(bucket));

  if (leftovers.length > 0) {
    orderedBuckets.push(leftovers);
  }

  const result: MenuItemRow[] = [];
  const usedIds = new Set<string>();
  const pointers = orderedBuckets.map(() => 0);

  let added = true;
  while (added) {
    added = false;
    for (let b = 0; b < orderedBuckets.length; b++) {
      const bucket = orderedBuckets[b];
      while (pointers[b] < bucket.length && usedIds.has(bucket[pointers[b]].id)) {
        pointers[b]++;
      }
      if (pointers[b] < bucket.length) {
        const nextItem = bucket[pointers[b]];
        pointers[b]++;
        usedIds.add(nextItem.id);
        result.push(nextItem);
        added = true;
      }
    }
  }

  return result;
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
  const budget = (searchParams.get("budget") ?? "all").trim().toLowerCase();

  try {
    const supabase = createSupabasePublicServerClient();
    const [restRes, itemsRes, ordersRes] = await Promise.all([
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
      supabase
        .from("orders")
        .select("restaurant_id")
        .in("status", ["picked_up", "delivered"]),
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

    const activeItems = ((itemsRes.data ?? []) as MenuItemRow[]).filter(
      (item) => !item.is_archived && restById.has(item.restaurant_id)
    );

    const EXCLUDED_CATEGORIES_BY_MEAL: Record<MealBreakKey, Set<string>> = {
      breakfast: new Set([
        "thali",
        "biryani",
        "full meal",
        "rice bowl",
        "bakery",
        "dessert",
        "pizza",
        "burger",
        "chaat",
        "noodles",
        "breads",
      ]),
      lunch: new Set([
        "breakfast",
        "snacks",
        "bakery",
        "coffee",
        "beverage",
        "dessert",
        "pizza",
        "chaat",
        "sandwich",
      ]),
      snacks: new Set([
        "breakfast",
        "thali",
        "full meal",
        "rice bowl",
        "breads",
        "main course",
      ]),
      evening_snacks: new Set([
        "breakfast",
        "thali",
        "full meal",
        "rice bowl",
        "breads",
        "main course",
      ]),
      dinner: new Set([
        "breakfast",
        "snacks",
        "bakery",
        "coffee",
        "beverage",
        "dessert",
        "pizza",
        "chaat",
        "sandwich",
      ]),
    };

    const excludedCats = EXCLUDED_CATEGORIES_BY_MEAL[meal];

    // Filter strictly by dish text (name + category + description), never rest.cuisine
    const mealItems = activeItems.filter((item) => {
      const itemCat = (item.category ?? "").trim().toLowerCase();
      if (excludedCats.has(itemCat)) {
        return false;
      }
      const dishText = `${item.name} ${item.category} ${item.description}`;
      if (matchesAnyKeyword(dishText, config.excludeKeywords)) {
        return false;
      }
      return matchesAnyKeyword(dishText, config.includeKeywords);
    });

    // Compute category counts from real mealItems
    const categories = config.categories
      .map((spec) => {
        const count = mealItems.filter((item) => {
          const dishText = `${item.name} ${item.category} ${item.description}`;
          return matchesAnyKeyword(dishText, spec.keywords);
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
        const dishText = `${item.name} ${item.category} ${item.description}`;
        return matchesAnyKeyword(dishText, selectedSpec.keywords);
      });
    } else if (category && category.toLowerCase() !== "all") {
      const catLower = category.toLowerCase();
      filteredItems = filteredItems.filter((item) =>
        `${item.name} ${item.category} ${item.description}`
          .toLowerCase()
          .includes(catLower)
      );
    }

    // Apply budget filter based on actual menu_items.price
    if (budget !== "all") {
      filteredItems = filteredItems.filter((item) => {
        const price = Number(item.price);
        if (budget === "under_50") return price < 50;
        if (budget === "50_100") return price >= 50 && price <= 100;
        if (budget === "100_150") return price > 100 && price <= 150;
        if (budget === "150_200") return price > 150 && price <= 200;
        if (budget === "above_200") return price > 200;
        return true;
      });
    }

    // Search across restaurant name, cuisine, item name, category, description, and Indian catalogue synonyms
    if (q) {
      filteredItems = filteredItems.filter((item) => {
        const rest = restById.get(item.restaurant_id);
        const catMatch = matchCatalogueItem(
          item.name,
          item.category,
          item.description
        );
        const catalogueText = catMatch
          ? `${catMatch.regionalCuisine} ${catMatch.searchKeywords.join(" ")}`
          : "";
        const haystack = `${rest?.name ?? ""} ${rest?.cuisine ?? ""} ${item.name} ${item.category} ${item.description} ${catalogueText}`.toLowerCase();
        return haystack.includes(q);
      });
    }

    // Genuine completed order counts per restaurant (never invented)
    const completedOrdersByRest = new Map<string, number>();
    if (!ordersRes.error && Array.isArray(ordersRes.data)) {
      for (const row of ordersRes.data as Array<{ restaurant_id: string }>) {
        completedOrdersByRest.set(
          row.restaurant_id,
          (completedOrdersByRest.get(row.restaurant_id) ?? 0) + 1
        );
      }
    }

    // Derive restaurants strictly from matching available items
    const countByRest = new Map<string, number>();
    const minPriceByRest = new Map<string, number>();
    for (const item of filteredItems) {
      countByRest.set(
        item.restaurant_id,
        (countByRest.get(item.restaurant_id) ?? 0) + 1
      );
      const price = Number(item.price);
      const prevMin = minPriceByRest.get(item.restaurant_id);
      if (prevMin === undefined || price < prevMin) {
        minPriceByRest.set(item.restaurant_id, price);
      }
    }

    const matchingRestaurants = restaurants
      .filter((r) => (countByRest.get(r.id) ?? 0) > 0)
      .map((r) => ({
        ...r,
        matching_item_count: countByRest.get(r.id) ?? 0,
        min_price: minPriceByRest.get(r.id) ?? null,
        completed_order_count: completedOrdersByRest.get(r.id) ?? 0,
      }))
      .sort(
        (a, b) =>
          b.matching_item_count - a.matching_item_count ||
          b.completed_order_count - a.completed_order_count ||
          a.name.localeCompare(b.name)
      );

    const orderedItems =
      !selectedSpec && (!category || category.toLowerCase() === "all")
        ? interleaveByCategories(filteredItems, config.categories)
        : prioritizeUniqueNames(filteredItems);

    const enrichedItems = orderedItems.slice(0, 24).map((item) => ({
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
