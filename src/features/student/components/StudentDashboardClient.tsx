"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STYLES,
} from "@/features/orders/labels";
import { type RecommendedMeal } from "@/features/student/api";
import {
  BreakPlannerHero,
  type BreakFulfilmentMode,
  type MealCategoryFilter,
} from "@/features/student/components/BreakPlannerHero";
import { CampusMealRadar } from "@/features/student/components/CampusMealRadar";
import { CategoryCarousel } from "@/features/student/components/CategoryCarousel";
import { FoodProductCard } from "@/features/student/components/FoodProductCard";
import { GroupMealRoomsSection } from "@/features/student/components/GroupMealRoomsSection";
import { PromoBannerCarousel } from "@/features/student/components/PromoBannerCarousel";
import type {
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
  initialMeals,
  initialSlots,
  initialOrders,
  initialError,
}: StudentDashboardClientProps) {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [visibleMealsCount, setVisibleMealsCount] = useState(6);
  const [recTab, setRecTab] = useState<RecTabKey>("recommended");

  const activeSlots = useMemo(
    () =>
      initialSlots.filter(
        (s) => s.is_active && s.capacity - s.current_bookings > 0
      ),
    [initialSlots]
  );

  const [selectedSlotId, setSelectedSlotId] = useState<string>(
    activeSlots[0]?.id ?? initialSlots[0]?.id ?? ""
  );
  const [fulfilmentMode, setFulfilmentMode] =
    useState<BreakFulfilmentMode>("pickup");
  const [mealCategory, setMealCategory] = useState<MealCategoryFilter>("All");

  const [offers, setOffers] = useState<SmartOfferItem[]>([]);
  const [availablePoints, setAvailablePoints] = useState<number | null>(null);
  const [offersLoading, setOffersLoading] = useState(true);
  const [recData, setRecData] = useState<RecommendationsPayload | null>(null);

  useEffect(() => {
    let active = true;
    async function loadDynamicStudentData() {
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
    void loadDynamicStudentData();
    return () => {
      active = false;
    };
  }, []);

  function handleSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    router.push(
      trimmed ? `/student/food?q=${encodeURIComponent(trimmed)}` : "/student/food"
    );
  }

  function handleOrderForBreak() {
    const el = document.getElementById("campus-meal-radar");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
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

  const selectedSlot =
    initialSlots.find((s) => s.id === selectedSlotId) ??
    activeSlots[0] ??
    null;

  const availableCategories = useMemo(
    () => Array.from(new Set(initialMeals.map((m) => m.category))).sort(),
    [initialMeals]
  );

  const filteredMeals = useMemo(() => {
    if (selectedCategory === "All") return initialMeals;
    const target = selectedCategory.toLowerCase();
    return initialMeals.filter(
      (m) =>
        m.category.toLowerCase() === target ||
        m.name.toLowerCase().includes(target) ||
        m.restaurant_name.toLowerCase().includes(target)
    );
  }, [initialMeals, selectedCategory]);

  const visibleMeals = filteredMeals.slice(0, visibleMealsCount);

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

  return (
    <div className="space-y-8">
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

      {/* 2. Campus Location, Greeting & Search */}
      <section className="flex flex-col gap-3 rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm font-bold text-cb-navy">
            Hi {fullName.split(" ")[0]} &middot;{" "}
            <span className="font-semibold text-cb-orange">
              Your Campus. Your Food. Your Break.
            </span>
          </p>
          <p className="text-[11px] text-cb-muted">
            Plan your break, check live kitchen slot capacity, or eat together
            with friends.
          </p>
        </div>

        <form
          onSubmit={handleSearch}
          className="flex w-full items-center gap-2 sm:max-w-sm"
        >
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search campus kitchens or dishes..."
            aria-label="Search restaurants and dishes"
            className="w-full rounded-xl border border-cb-grey bg-cb-bg px-3.5 py-2 text-xs text-cb-navy outline-none transition-colors placeholder:text-cb-muted focus:border-cb-orange focus:bg-cb-white"
          />
          <button
            type="submit"
            className="shrink-0 rounded-xl bg-cb-orange px-4 py-2 text-xs font-bold text-cb-white transition-colors hover:bg-cb-orange-hover"
          >
            Search
          </button>
        </form>
      </section>

      {/* Active Order Banner (Only when student has an active order) */}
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

      {/* 3. Compact Quick-Access Cards */}
      <section aria-label="Quick access shortcuts">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href="/student/rewards"
            className="flex flex-col justify-between rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs transition-colors hover:border-cb-orange"
          >
            <div>
              <span className="inline-block rounded-full bg-cb-warm-white px-2.5 py-0.5 text-[10px] font-bold uppercase text-cb-orange">
                Offers &amp; Rewards
              </span>
              <p className="mt-2 text-lg font-bold text-cb-navy">
                {availablePoints !== null ? `${availablePoints} pts` : "Rewards"}
              </p>
              <p className="mt-0.5 text-xs text-cb-muted">
                {offers.length > 0
                  ? `${offers.length} active coupons available`
                  : "View coupons & reward points"}
              </p>
            </div>
            <span className="mt-3 text-xs font-semibold text-cb-orange">
              View Offers &rarr;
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
              {latestActiveOrder ? (
                <>
                  <p className="mt-2 font-mono text-lg font-bold text-cb-navy">
                    {latestActiveOrder.pickup_code}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-cb-muted">
                    {ORDER_STATUS_LABELS[latestActiveOrder.order_status]} &middot;{" "}
                    {latestActiveOrder.restaurant_name}
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-2 text-sm font-bold text-cb-navy">
                    No active pickup order
                  </p>
                  <p className="mt-0.5 text-xs text-cb-muted">
                    QR pass appears when order is ready
                  </p>
                </>
              )}
            </div>
            <span className="mt-3 text-xs font-semibold text-cb-teal">
              Open Pickup Pass &rarr;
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
              <p className="mt-2 truncate text-sm font-bold capitalize text-cb-navy">
                {prefsLabel}
              </p>
              <p className="mt-0.5 text-xs text-cb-muted">
                Diet, spice, cuisines &amp; budget
              </p>
            </div>
            <span className="mt-3 text-xs font-semibold text-cb-orange">
              Edit Preferences &rarr;
            </span>
          </Link>

          <Link
            href="/student/slots"
            className="flex flex-col justify-between rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs transition-colors hover:border-cb-orange"
          >
            <div>
              <span className="inline-block rounded-full bg-cb-warm-white px-2.5 py-0.5 text-[10px] font-bold uppercase text-cb-orange">
                Available Slots
              </span>
              {upcomingSlots.length > 0 ? (
                <div className="mt-2 space-y-1">
                  {upcomingSlots.map((slot) => (
                    <p
                      key={slot.id}
                      className="truncate text-xs font-semibold text-cb-navy"
                    >
                      {slot.start_time.slice(0, 5)}&ndash;
                      {slot.end_time.slice(0, 5)}{" "}
                      <span className="font-normal text-cb-teal">
                        ({slot.capacity - slot.current_bookings} left)
                      </span>
                    </p>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs text-cb-muted">
                  Check upcoming campus hub windows
                </p>
              )}
            </div>
            <span className="mt-3 text-xs font-semibold text-cb-orange">
              View All Slots &rarr;
            </span>
          </Link>
        </div>
      </section>

      {/* 4. Break-Time Planner Hero */}
      <BreakPlannerHero
        slots={initialSlots}
        selectedSlotId={selectedSlot?.id ?? ""}
        onSelectSlotId={setSelectedSlotId}
        fulfilmentMode={fulfilmentMode}
        onChangeFulfilmentMode={setFulfilmentMode}
        mealCategory={mealCategory}
        onChangeMealCategory={setMealCategory}
        onOrderForBreak={handleOrderForBreak}
      />

      {/* 5. Campus Meal Radar */}
      <CampusMealRadar
        restaurants={initialRestaurants}
        selectedSlot={selectedSlot}
        fulfilmentMode={fulfilmentMode}
        mealCategory={mealCategory}
        offerBadgeByRestaurant={offerBadgeByRestaurant}
      />

      {/* 6. Group Meal Rooms */}
      <GroupMealRoomsSection
        restaurants={initialRestaurants}
        slots={initialSlots}
        selectedSlotId={selectedSlot?.id ?? ""}
      />

      {/* 7. Food Category Discovery & Popular Dishes */}
      <CategoryCarousel
        selectedCategory={selectedCategory}
        onSelectCategory={(cat) => {
          setSelectedCategory(cat);
          setVisibleMealsCount(6);
        }}
        availableCategories={availableCategories}
      />

      <section aria-labelledby="popular-on-campus-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="popular-on-campus-heading"
              className="text-lg font-bold text-cb-navy"
            >
              Popular on Campus
              {selectedCategory !== "All" ? ` — ${selectedCategory}` : ""}
            </h2>
            <p className="text-xs text-cb-muted">
              Available dishes ready for your break window
            </p>
          </div>
          <div className="flex items-center gap-3">
            {selectedCategory !== "All" ? (
              <button
                type="button"
                onClick={() => setSelectedCategory("All")}
                className="text-xs font-semibold text-cb-muted hover:text-cb-orange"
              >
                Clear filter
              </button>
            ) : null}
            <Link
              href="/student/food"
              className="text-xs font-semibold text-cb-orange hover:underline"
            >
              Full Menu Inventory &rarr;
            </Link>
          </div>
        </div>

        {visibleMeals.length === 0 ? (
          <div className="rounded-2xl border border-cb-grey bg-cb-white p-6 text-xs text-cb-muted">
            No dishes match &ldquo;{selectedCategory}&rdquo; in this featured
            slice.{" "}
            <Link
              href={`/student/food?category=${encodeURIComponent(selectedCategory)}`}
              className="font-semibold text-cb-orange hover:underline"
            >
              Search full 400+ dish catalog &rarr;
            </Link>
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {visibleMeals.map((meal) => (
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

            {visibleMealsCount < filteredMeals.length ? (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => setVisibleMealsCount((prev) => prev + 6)}
                  className="rounded-xl border border-cb-grey bg-cb-white px-5 py-2.5 text-xs font-bold text-cb-navy shadow-xs transition-colors hover:border-cb-orange hover:text-cb-orange"
                >
                  Load More Dishes
                </button>
              </div>
            ) : null}
          </>
        )}
      </section>

      {/* 8. Student-Focused Offers */}
      <PromoBannerCarousel offers={offers} loading={offersLoading} />

      {/* 9. Personalized Food Recommendations */}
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

      {/* 10. Monthly Dabba & Subscription Highlights */}
      <section className="rounded-2xl border border-cb-grey bg-cb-warm-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-block rounded-full bg-cb-white px-3 py-0.5 text-[10px] font-bold uppercase text-cb-orange border border-cb-grey">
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
