"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STYLES,
} from "@/features/orders/labels";
import { type RecommendedMeal } from "@/features/student/api";
import {
  BreakPlannerHero,
  type BreakFulfilmentMode,
  type MealBreakKey,
} from "@/features/student/components/BreakPlannerHero";
import { FoodProductCard } from "@/features/student/components/FoodProductCard";
import { GroupMealRoomsSection } from "@/features/student/components/GroupMealRoomsSection";
import { PromoBannerCarousel } from "@/features/student/components/PromoBannerCarousel";
import { RestaurantCard } from "@/features/student/components/RestaurantCard";
import type {
  MenuItemRow,
  NotificationRow,
  OrderStatus,
  PickupSlotRow,
  RestaurantRow,
  StudentOrderSummary,
} from "@/types/database";
import type { SmartOfferItem } from "@/types/offers";
import type {
  RecommendationsPayload,
  RecommendedFoodItem,
} from "@/types/recommendations";

const ACTIVE_ORDER_STATUSES: readonly OrderStatus[] = [
  "pending",
  "confirmed",
  "preparing",
  "ready_for_pickup",
];

type RecTabKey = "recommended" | "previous" | "budget" | "trending";

type BudgetFilterKey =
  | "all"
  | "under_50"
  | "50_100"
  | "100_150"
  | "150_200"
  | "above_200";

const BUDGET_FILTERS: Array<{ key: BudgetFilterKey; label: string }> = [
  { key: "all", label: "All Prices" },
  { key: "under_50", label: "Under ₹50" },
  { key: "50_100", label: "₹50–₹100" },
  { key: "100_150", label: "₹100–₹150" },
  { key: "150_200", label: "₹150–₹200" },
  { key: "above_200", label: "Above ₹200" },
];

interface BreakDiscoveryResponse {
  meal: MealBreakKey;
  mealLabel: string;
  categories: Array<{ label: string; count: number }>;
  restaurants: Array<
    RestaurantRow & {
      matching_item_count: number;
      min_price?: number | null;
      completed_order_count?: number;
    }
  >;
  items: Array<MenuItemRow & { restaurant_name: string }>;
  totalRestaurants: number;
  totalItems: number;
}

interface StudentDashboardClientProps {
  fullName: string;
  accessDenied: boolean;
  initialRestaurants: RestaurantRow[];
  initialMeals: RecommendedMeal[];
  initialSlots: PickupSlotRow[];
  initialOrders: StudentOrderSummary[];
  initialNotifications: NotificationRow[];
  initialError: string | null;
}

export function StudentDashboardClient({
  fullName,
  accessDenied,
  initialRestaurants,
  initialSlots,
  initialOrders,
  initialError,
}: StudentDashboardClientProps) {
  const activeSlots = useMemo(
    () =>
      initialSlots.filter(
        (s) => s.is_active && s.capacity - s.current_bookings > 0
      ),
    [initialSlots]
  );

  // Break-Time state
  const [mealBreak, setMealBreak] = useState<MealBreakKey>("lunch");
  const [selectedSlotId, setSelectedSlotId] = useState<string>(
    activeSlots[0]?.id ?? initialSlots[0]?.id ?? ""
  );
  const [fulfilmentMode, setFulfilmentMode] =
    useState<BreakFulfilmentMode>("pickup");
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [budgetFilter, setBudgetFilter] = useState<BudgetFilterKey>("all");
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  // Discovery results from /api/student/break-discovery (with AbortController)
  const [discovery, setDiscovery] = useState<BreakDiscoveryResponse | null>(null);
  const [discoveryLoading, setDiscoveryLoading] = useState(true);
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);
  const [visibleMealsCount, setVisibleMealsCount] = useState(6);
  const [visibleRestaurantsCount, setVisibleRestaurantsCount] = useState(8);

  // Secondary sections state
  const [recTab, setRecTab] = useState<RecTabKey>("recommended");
  const [offers, setOffers] = useState<SmartOfferItem[]>([]);
  const [availablePoints, setAvailablePoints] = useState<number | null>(null);
  const [offersLoading, setOffersLoading] = useState(true);
  const [recData, setRecData] = useState<RecommendationsPayload | null>(null);

  // Debounce search input (250ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Fetch dynamic meal-break categories, dishes, and restaurants with AbortController
  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function loadBreakDiscovery() {
      setDiscoveryLoading(true);
      setDiscoveryError(null);
      try {
        const params = new URLSearchParams({ meal: mealBreak });
        if (selectedCategory && selectedCategory !== "All") {
          params.set("category", selectedCategory);
        }
        if (budgetFilter !== "all") {
          params.set("budget", budgetFilter);
        }
        if (debouncedQuery) {
          params.set("q", debouncedQuery);
        }
        const res = await fetch(
          `/api/student/break-discovery?${params.toString()}`,
          { cache: "no-store", signal: controller.signal }
        );
        const payload = (await res.json()) as BreakDiscoveryResponse & {
          error?: string;
        };
        if (!active || controller.signal.aborted) return;
        if (!res.ok) {
          setDiscoveryError(payload.error ?? "Failed to load meal discovery.");
        } else {
          setDiscovery(payload);
        }
      } catch (err) {
        if (!active || (err instanceof Error && err.name === "AbortError")) {
          return;
        }
        setDiscoveryError("Network error while loading meal discovery.");
      } finally {
        if (active && !controller.signal.aborted) {
          setDiscoveryLoading(false);
        }
      }
    }

    void loadBreakDiscovery();
    return () => {
      active = false;
      controller.abort();
    };
  }, [mealBreak, selectedCategory, budgetFilter, debouncedQuery]);

  // Fetch offers & personalized recommendations once
  useEffect(() => {
    let active = true;
    async function loadSecondary() {
      const [offersRes, recRes] = await Promise.all([
        fetch("/api/student/offers", { cache: "no-store" }).catch(() => null),
        fetch("/api/student/recommendations?limit=8", {
          cache: "no-store",
        }).catch(() => null),
      ]);
      if (!active) return;

      if (offersRes && offersRes.ok) {
        const o = (await offersRes.json()) as {
          offers?: SmartOfferItem[];
          loyalty?: { account?: { available_points?: number } };
        };
        setOffers(Array.isArray(o.offers) ? o.offers : []);
        setAvailablePoints(o.loyalty?.account?.available_points ?? 0);
      }
      setOffersLoading(false);

      if (recRes && recRes.ok) {
        const r = (await recRes.json()) as RecommendationsPayload;
        setRecData(r);
      }
    }
    void loadSecondary();
    return () => {
      active = false;
    };
  }, []);

  function handleChangeMealBreak(nextMeal: MealBreakKey) {
    setMealBreak(nextMeal);
    setSelectedCategory("All");
    setVisibleMealsCount(6);
    setVisibleRestaurantsCount(8);
  }

  function handleSearchSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setDebouncedQuery(searchInput.trim());
  }

  function handleOrderForBreak() {
    document
      .getElementById("available-dishes-section")
      ?.scrollIntoView({ behavior: "smooth" });
  }

  const offerBadgeByRestaurant = useMemo(() => {
    const map = new Map<string, string>();
    for (const offer of offers) {
      if (offer.restaurant_id && !map.has(offer.restaurant_id)) {
        const label =
          offer.discount_type === "percentage"
            ? `${offer.code}: ${Number(offer.discount_value).toFixed(0)}% OFF`
            : offer.discount_type === "flat"
            ? `${offer.code}: ₹${Number(offer.discount_value).toFixed(0)} OFF`
            : offer.code;
        map.set(offer.restaurant_id, label);
      }
    }
    return map;
  }, [offers]);

  const activeOrders = initialOrders.filter((o) =>
    ACTIVE_ORDER_STATUSES.includes(o.order_status)
  );
  const latestActiveOrder = activeOrders[0] ?? null;
  const upcomingSlots = activeSlots.slice(0, 2);

  const prefs = recData?.preferences;
  const prefsLabel = prefs?.is_configured
    ? [
        prefs.dietary_preference !== "any"
          ? prefs.dietary_preference.replaceAll("_", " ")
          : null,
        prefs.spice_preference !== "any" ? prefs.spice_preference : null,
        prefs.max_budget_inr
          ? `≤₹${Number(prefs.max_budget_inr).toFixed(0)}`
          : null,
      ]
        .filter(Boolean)
        .join(" · ") || "Configured"
    : "Not customized yet";

  const recItems: RecommendedFoodItem[] = useMemo(() => {
    const s = recData?.sections;
    if (!s) return [];
    if (recTab === "previous") return s.basedOnPreviousOrders ?? [];
    if (recTab === "budget") return s.withinYourBudget ?? [];
    if (recTab === "trending") return s.trendingOnCampus ?? [];
    return s.recommendedForYou ?? [];
  }, [recData, recTab]);

  const itemsToShow = (discovery?.items ?? []).slice(0, visibleMealsCount);
  const restaurantsToShow = (discovery?.restaurants ?? []).slice(
    0,
    visibleRestaurantsCount
  );

  return (
    <div className="space-y-6">
      {accessDenied ? (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900"
        >
          Access restricted: Student accounts cannot open Restaurant or Admin
          dashboards.
        </div>
      ) : null}

      {initialError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-700">
          Unable to load dashboard data from Supabase: {initialError}
        </div>
      ) : null}

      {/* 2. Your Next Meal Break (with personalized greeting) */}
      <div className="space-y-3">
        <p className="text-xs font-semibold text-cb-muted">
          Welcome back, <span className="text-cb-navy">{fullName}</span>
        </p>
        <BreakPlannerHero
          slots={initialSlots}
          selectedSlotId={selectedSlotId}
          onSelectSlotId={setSelectedSlotId}
          fulfilmentMode={fulfilmentMode}
          onChangeFulfilmentMode={setFulfilmentMode}
          mealBreak={mealBreak}
          onChangeMealBreak={handleChangeMealBreak}
          onOrderForBreak={handleOrderForBreak}
        />
      </div>

      {/* 3. Available Dishes for Selected Meal (Meal Categories + Dishes ABOVE Search & Restaurants) */}
      <section
        id="available-dishes-section"
        aria-labelledby="available-dishes-heading"
        className="space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="available-dishes-heading"
              className="text-lg font-bold text-cb-navy"
            >
              Available {discovery?.mealLabel ?? "Meal"} Dishes
              {selectedCategory !== "All" ? ` · ${selectedCategory}` : ""}
            </h2>
            <p className="text-xs text-cb-muted">
              {discoveryLoading
                ? "Updating dishes for selected break..."
                : `${discovery?.totalItems ?? 0} available dishes across ${discovery?.totalRestaurants ?? 0} kitchens`}
            </p>
          </div>
          <Link
            href="/student/food"
            className="text-xs font-semibold text-cb-orange hover:underline"
          >
            Full Menu Inventory &rarr;
          </Link>
        </div>

        {/* Meal-Specific Category Chips */}
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory("All");
              setVisibleMealsCount(6);
              setVisibleRestaurantsCount(8);
            }}
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              selectedCategory === "All"
                ? "border-cb-orange bg-cb-orange text-cb-white"
                : "border-cb-grey bg-cb-white text-cb-navy hover:border-cb-orange"
            }`}
          >
            All ({discovery?.totalItems ?? "..."})
          </button>
          {(discovery?.categories ?? []).map((cat) => {
            const active = selectedCategory === cat.label;
            return (
              <button
                key={cat.label}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.label);
                  setVisibleMealsCount(6);
                  setVisibleRestaurantsCount(8);
                }}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "border-cb-orange bg-cb-orange text-cb-white"
                    : "border-cb-grey bg-cb-white text-cb-navy hover:border-cb-orange"
                }`}
              >
                {cat.label} ({cat.count})
              </button>
            );
          })}
        </div>

        {/* Budget-Friendly Price Filters */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-bold uppercase tracking-wide text-cb-muted">
            Budget:
          </span>
          {BUDGET_FILTERS.map((b) => {
            const active = budgetFilter === b.key;
            return (
              <button
                key={b.key}
                type="button"
                onClick={() => {
                  setBudgetFilter(b.key);
                  setVisibleMealsCount(6);
                  setVisibleRestaurantsCount(8);
                }}
                className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                  active
                    ? "border-cb-teal bg-cb-teal text-cb-white"
                    : "border-cb-grey bg-cb-white text-cb-navy hover:border-cb-teal"
                }`}
              >
                {b.label}
              </button>
            );
          })}
        </div>

        {discoveryLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="h-60 animate-pulse rounded-2xl border border-cb-grey bg-cb-white"
              />
            ))}
          </div>
        ) : itemsToShow.length === 0 ? (
          <div className="rounded-2xl border border-cb-grey bg-cb-white p-6 text-center text-xs text-cb-muted">
            No available dishes matched{" "}
            {debouncedQuery ? `"${debouncedQuery}" in ` : ""}
            {selectedCategory !== "All" ? `${selectedCategory} for ` : ""}
            {discovery?.mealLabel ?? mealBreak}.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {itemsToShow.map((meal) => (
                <FoodProductCard
                  key={meal.id}
                  item={meal}
                  restaurantName={meal.restaurant_name}
                  offerLabel={
                    offerBadgeByRestaurant.get(meal.restaurant_id) ?? null
                  }
                />
              ))}
            </div>
            {discovery && visibleMealsCount < discovery.items.length ? (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => setVisibleMealsCount((prev) => prev + 6)}
                  className="rounded-xl border border-cb-grey bg-cb-white px-5 py-2 text-xs font-bold text-cb-navy shadow-xs transition-colors hover:border-cb-orange hover:text-cb-orange"
                >
                  Load More Dishes ({discovery.items.length - visibleMealsCount}{" "}
                  more)
                </button>
              </div>
            ) : null}
          </>
        )}
      </section>

      {/* 4. Working Search Bar (Between Available Dishes and Popular Restaurants) */}
      <section aria-label="Search restaurants and dishes">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-wrap items-center gap-2 rounded-2xl border border-cb-grey bg-cb-white p-3 shadow-xs sm:flex-nowrap"
        >
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={`Search ${discovery?.mealLabel ?? "meal"} restaurants, dishes, categories, or cuisines...`}
            aria-label="Search restaurants, food items, categories, or cuisines"
            className="w-full flex-1 rounded-xl border border-cb-grey bg-cb-bg px-3.5 py-2.5 text-sm text-cb-navy outline-none transition-colors placeholder:text-cb-muted focus:border-cb-orange focus:bg-cb-white"
          />
          <div className="flex w-full gap-2 sm:w-auto">
            {searchInput ? (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setDebouncedQuery("");
                }}
                className="flex-1 rounded-xl border border-cb-grey bg-cb-white px-3.5 py-2.5 text-xs font-semibold text-cb-navy hover:border-cb-orange sm:flex-none"
              >
                Clear
              </button>
            ) : null}
            <button
              type="submit"
              className="flex-1 rounded-xl bg-cb-orange px-5 py-2.5 text-xs font-bold text-cb-white shadow-xs transition-colors hover:bg-cb-orange-hover sm:flex-none"
            >
              Search
            </button>
          </div>
        </form>
      </section>

      {/* 5. Popular Restaurants for Selected Meal (BELOW Available Dishes & Search Bar) */}
      <section
        id="popular-restaurants-section"
        aria-labelledby="popular-restaurants-heading"
        className="space-y-4"
      >
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2
              id="popular-restaurants-heading"
              className="text-lg font-bold text-cb-navy"
            >
              Popular Restaurants for {discovery?.mealLabel ?? "Your Break"}
              {selectedCategory !== "All" ? ` · ${selectedCategory}` : ""}
            </h2>
            <p className="text-xs text-cb-muted">
              {discoveryLoading
                ? "Filtering kitchens with matching dishes..."
                : `${discovery?.totalRestaurants ?? 0} kitchens serving matching available dishes`}
              {debouncedQuery ? ` for "${debouncedQuery}"` : ""}
            </p>
          </div>
          <Link
            href="/student/restaurants"
            className="text-xs font-semibold text-cb-orange hover:underline"
          >
            All {initialRestaurants.length} kitchens &rarr;
          </Link>
        </div>

        {discoveryError ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
            {discoveryError}
          </div>
        ) : discoveryLoading ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-52 animate-pulse rounded-2xl border border-cb-grey bg-cb-white"
              />
            ))}
          </div>
        ) : restaurantsToShow.length === 0 ? (
          <div className="rounded-2xl border border-cb-grey bg-cb-white p-6 text-center">
            <p className="text-sm font-bold text-cb-navy">
              No matching kitchens found
            </p>
            <p className="mt-1 text-xs text-cb-muted">
              Try clearing your search or selecting another meal category.
            </p>
            <div className="mt-3 flex justify-center gap-2">
              {debouncedQuery ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setDebouncedQuery("");
                  }}
                  className="rounded-xl border border-cb-grey bg-cb-bg px-3.5 py-2 text-xs font-semibold text-cb-navy"
                >
                  Clear Search
                </button>
              ) : null}
              {selectedCategory !== "All" ? (
                <button
                  type="button"
                  onClick={() => setSelectedCategory("All")}
                  className="rounded-xl bg-cb-orange px-3.5 py-2 text-xs font-bold text-cb-white"
                >
                  Show All {discovery?.mealLabel}
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {restaurantsToShow.map((restaurant) => (
                <RestaurantCard
                  key={restaurant.id}
                  restaurant={restaurant}
                  matchingItemCount={restaurant.matching_item_count}
                  minPrice={restaurant.min_price ?? null}
                  completedOrderCount={restaurant.completed_order_count ?? 0}
                  activeDiscountBadge={
                    offerBadgeByRestaurant.get(restaurant.id) ?? null
                  }
                />
              ))}
            </div>

            {discovery &&
            visibleRestaurantsCount < discovery.restaurants.length ? (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => setVisibleRestaurantsCount((prev) => prev + 8)}
                  className="rounded-xl border border-cb-grey bg-cb-white px-5 py-2 text-xs font-bold text-cb-navy shadow-xs transition-colors hover:border-cb-orange hover:text-cb-orange"
                >
                  Load More Kitchens (
                  {discovery.restaurants.length - visibleRestaurantsCount}{" "}
                  remaining)
                </button>
              </div>
            ) : null}
          </>
        )}
      </section>

      {/* 6. Remaining Homepage Sections */}
      {latestActiveOrder ? (
        <Link
          href={`/student/orders/${latestActiveOrder.id}`}
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cb-orange/40 bg-cb-white p-4 shadow-xs transition-colors hover:border-cb-orange"
        >
          <div className="flex items-center gap-3">
            <span className="rounded-xl bg-cb-warm-white px-3 py-2 font-mono text-xs font-bold text-cb-orange">
              {latestActiveOrder.pickup_code}
            </span>
            <div>
              <p className="text-xs font-bold text-cb-navy">
                Active Order &middot; {latestActiveOrder.restaurant_name}
              </p>
              <p className="text-[11px] text-cb-muted">
                Slot {latestActiveOrder.pickup_date} &middot;{" "}
                {latestActiveOrder.start_time.slice(0, 5)}&ndash;
                {latestActiveOrder.end_time.slice(0, 5)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                ORDER_STATUS_STYLES[latestActiveOrder.order_status]
              }`}
            >
              {ORDER_STATUS_LABELS[latestActiveOrder.order_status]}
            </span>
            <span className="text-xs font-bold text-cb-orange">
              Track Order &rarr;
            </span>
          </div>
        </Link>
      ) : null}

      <section aria-label="Quick access shortcuts">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Link
            href="/student/rewards"
            className="flex flex-col justify-between rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs transition-colors hover:border-cb-orange"
          >
            <div>
              <span className="inline-block rounded-full bg-cb-warm-white px-2.5 py-0.5 text-[10px] font-bold uppercase text-cb-orange">
                Offers &amp; Rewards
              </span>
              <p className="mt-2 text-base font-bold text-cb-navy">
                {availablePoints !== null ? `${availablePoints} pts` : "Rewards"}
              </p>
              <p className="mt-0.5 text-[11px] text-cb-muted">
                {offers.length > 0
                  ? `${offers.length} active coupons`
                  : "Coupons & points"}
              </p>
            </div>
            <span className="mt-2 text-xs font-semibold text-cb-orange">
              Open &rarr;
            </span>
          </Link>

          <Link
            href="/student/pickup-pass"
            className="flex flex-col justify-between rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs transition-colors hover:border-cb-orange"
          >
            <div>
              <span className="inline-block rounded-full bg-cb-teal/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-cb-teal">
                Pickup Pass
              </span>
              <p className="mt-2 truncate font-mono text-sm font-bold text-cb-navy">
                {latestActiveOrder ? latestActiveOrder.pickup_code : "No active pass"}
              </p>
              <p className="mt-0.5 text-[11px] text-cb-muted">
                QR &amp; code collection
              </p>
            </div>
            <span className="mt-2 text-xs font-semibold text-cb-teal">
              Open &rarr;
            </span>
          </Link>

          <Link
            href="/student/preferences"
            className="flex flex-col justify-between rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs transition-colors hover:border-cb-orange"
          >
            <div>
              <span className="inline-block rounded-full bg-cb-bg px-2.5 py-0.5 text-[10px] font-bold uppercase text-cb-navy">
                Food Preferences
              </span>
              <p className="mt-2 truncate text-xs font-bold capitalize text-cb-navy">
                {prefsLabel}
              </p>
              <p className="mt-0.5 text-[11px] text-cb-muted">
                Diet, spice &amp; budget
              </p>
            </div>
            <span className="mt-2 text-xs font-semibold text-cb-orange">
              Edit &rarr;
            </span>
          </Link>

          <Link
            href="/student/slots"
            className="flex flex-col justify-between rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs transition-colors hover:border-cb-orange"
          >
            <div>
              <span className="inline-block rounded-full bg-cb-warm-white px-2.5 py-0.5 text-[10px] font-bold uppercase text-cb-orange">
                Pickup Slots
              </span>
              <p className="mt-2 text-xs font-bold text-cb-navy">
                {upcomingSlots.length > 0
                  ? `${upcomingSlots[0].start_time.slice(0, 5)}–${upcomingSlots[0].end_time.slice(0, 5)}`
                  : "Check schedule"}
              </p>
              <p className="mt-0.5 text-[11px] text-cb-muted">
                {upcomingSlots.length > 0
                  ? `${upcomingSlots[0].capacity - upcomingSlots[0].current_bookings} spots left`
                  : "View hub windows"}
              </p>
            </div>
            <span className="mt-2 text-xs font-semibold text-cb-orange">
              View All &rarr;
            </span>
          </Link>
        </div>
      </section>

      <GroupMealRoomsSection
        restaurants={initialRestaurants}
        slots={initialSlots}
        selectedSlotId={selectedSlotId}
      />

      <PromoBannerCarousel offers={offers} loading={offersLoading} />

      {recData ? (
        <section
          aria-labelledby="personalized-recs-heading"
          className="space-y-4 rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2
                  id="personalized-recs-heading"
                  className="text-lg font-bold text-cb-navy"
                >
                  Personalized Food Recommendations
                </h2>
                <span className="rounded-full bg-cb-warm-white px-2.5 py-0.5 text-[10px] font-bold text-cb-orange">
                  {recData.meta?.is_personalized
                    ? "Tailored to You"
                    : "Popular & Preference-Ready"}
                </span>
              </div>
              <p className="text-xs text-cb-muted">
                Ranked from your saved preferences, order history, and budget
              </p>
            </div>
            <Link
              href="/student/preferences"
              className="text-xs font-semibold text-cb-orange hover:underline"
            >
              Customize Preferences &rarr;
            </Link>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["recommended", "Recommended for You"],
                ["previous", "Based on Previous Orders"],
                ["budget", "Within Your Budget"],
                ["trending", "Trending on Campus"],
              ] as [RecTabKey, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setRecTab(key)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  recTab === key
                    ? "border-cb-orange bg-cb-orange text-cb-white"
                    : "border-cb-grey bg-cb-bg text-cb-navy hover:border-cb-orange"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {recItems.length === 0 ? (
            <div className="rounded-xl border border-cb-grey bg-cb-bg p-4 text-xs text-cb-muted">
              No items in this section yet. Place an order or adjust your food
              preferences to unlock tailored picks.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {recItems.slice(0, 4).map((item) => (
                <FoodProductCard
                  key={item.id}
                  item={{
                    id: item.id,
                    restaurant_id: item.restaurant_id,
                    name: item.name,
                    description: item.reason,
                    price: Number(item.price),
                    category: item.category,
                    image_url: item.image_url,
                    is_available: true,
                    created_at: "",
                  }}
                  restaurantName={item.restaurant_name}
                  offerLabel={
                    offerBadgeByRestaurant.get(item.restaurant_id) ?? null
                  }
                />
              ))}
            </div>
          )}
        </section>
      ) : null}

      <section className="rounded-2xl border border-cb-grey bg-cb-warm-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-block rounded-full border border-cb-grey bg-cb-white px-3 py-0.5 text-[10px] font-bold uppercase text-cb-orange">
              Monthly Dabba &amp; Subscriptions
            </span>
            <h2 className="mt-2 text-lg font-bold text-cb-navy">
              Schedule Your Weekly &amp; Monthly Campus Meals
            </h2>
            <p className="mt-1 text-xs text-cb-muted">
              Daily Lunch, Dinner, or Lunch + Dinner plans with flexible meal
              skipping and pause/resume controls.
            </p>
          </div>
          <Link
            href="/student/subscriptions"
            className="shrink-0 rounded-xl bg-cb-orange px-5 py-2.5 text-xs font-bold text-cb-white shadow-xs transition-colors hover:bg-cb-orange-hover"
          >
            Explore Dabba Plans &rarr;
          </Link>
        </div>
      </section>
    </div>
  );
}
