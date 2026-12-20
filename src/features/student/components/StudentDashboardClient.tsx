"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STYLES,
} from "@/features/orders/labels";
import { type RecommendedMeal } from "@/features/student/api";
import { FoodImage } from "@/features/student/components/FoodImage";
import { RestaurantCard } from "@/features/student/components/RestaurantCard";
import { useCart } from "@/features/student/context/CartContext";
import type {
  MenuItemRow,
  NotificationRow,
  OrderStatus,
  PickupSlotRow,
  RestaurantRow,
  StudentOrderSummary,
} from "@/types/database";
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

const POPULAR_CATEGORIES = [
  "Thali",
  "Rice Bowl",
  "Tiffin",
  "Pizza",
  "Burger",
  "Noodles",
  "Biryani",
  "Chaat",
  "Breakfast",
  "Dessert",
  "Beverage",
];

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
  const { addItem, getItemQuantity } = useCart();
  const [searchQuery, setSearchQuery] = useState("");
  const [offersSummary, setOffersSummary] = useState<{
    points: number;
    couponsCount: number;
  } | null>(null);
  const [recData, setRecData] = useState<RecommendationsPayload | null>(null);

  useEffect(() => {
    let active = true;
    async function loadCompactData() {
      const [offersRes, recRes] = await Promise.all([
        fetch("/api/student/offers", { cache: "no-store" }).catch(() => null),
        fetch("/api/student/recommendations?limit=4", {
          cache: "no-store",
        }).catch(() => null),
      ]);
      if (!active) return;

      if (offersRes && offersRes.ok) {
        const o = (await offersRes.json()) as {
          offers?: unknown[];
          loyalty?: { account?: { available_points?: number } };
        };
        setOffersSummary({
          points: o.loyalty?.account?.available_points ?? 0,
          couponsCount: Array.isArray(o.offers) ? o.offers.length : 0,
        });
      }

      if (recRes && recRes.ok) {
        const r = (await recRes.json()) as RecommendationsPayload;
        setRecData(r);
      }
    }
    void loadCompactData();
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

  function handleAddRecToCart(item: RecommendedFoodItem) {
    const menuItem: MenuItemRow = {
      id: item.id,
      restaurant_id: item.restaurant_id,
      name: item.name,
      description: item.description,
      price: Number(item.price),
      category: item.category,
      image_url: item.image_url,
      is_available: true,
      created_at: new Date().toISOString(),
    };
    addItem(
      { id: item.restaurant_id, name: item.restaurant_name },
      menuItem
    );
  }

  const activeOrders = initialOrders.filter((o) =>
    ACTIVE_ORDER_STATUSES.includes(o.order_status)
  );
  const latestActiveOrder = activeOrders[0] ?? null;

  const upcomingSlots = initialSlots
    .filter((s) => s.is_active && s.capacity - s.current_bookings > 0)
    .slice(0, 2);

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

  const personalizedItems = recData?.sections?.recommendedForYou?.slice(0, 4) ?? [];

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

      {/* Top Section: Greeting + Campus Location + Search */}
      <section className="rounded-2xl border border-cb-grey bg-cb-warm-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-cb-white px-3 py-1 text-[11px] font-semibold text-cb-navy border border-cb-grey">
              <span className="h-2 w-2 rounded-full bg-cb-teal" />
              Campus Pickup Hub &amp; Delivery
            </span>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-cb-navy sm:text-3xl">
              Hi {fullName.split(" ")[0]}, ready to eat?
            </h1>
            <p className="mt-1 text-sm font-medium text-cb-orange">
              Your Food, Ready Before Your Break.
            </p>
          </div>

          <form
            onSubmit={handleSearch}
            className="flex w-full items-center gap-2 lg:max-w-md"
          >
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search restaurants or dishes..."
              aria-label="Search restaurants and dishes"
              className="w-full rounded-xl border border-cb-grey bg-cb-white px-4 py-2.5 text-sm text-cb-navy outline-none transition-colors placeholder:text-cb-muted focus:border-cb-orange"
            />
            <button
              type="submit"
              className="shrink-0 rounded-xl bg-cb-orange px-4 py-2.5 text-xs font-bold text-cb-white shadow-xs transition-colors hover:bg-cb-orange-hover"
            >
              Search
            </button>
          </form>
        </div>
      </section>

      {/* Active Order Banner (only shown when an active order exists) */}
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
              Track &rarr;
            </span>
          </div>
        </Link>
      ) : null}

      {/* Quick Access 4-Card Grid */}
      <section aria-label="Quick access shortcuts">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {/* A. Offers & Rewards */}
          <Link
            href="/student/rewards"
            className="flex flex-col justify-between rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs transition-colors hover:border-cb-orange"
          >
            <div>
              <span className="inline-block rounded-full bg-cb-warm-white px-2.5 py-0.5 text-[10px] font-bold uppercase text-cb-orange">
                Offers &amp; Rewards
              </span>
              <p className="mt-2.5 text-lg font-bold text-cb-navy">
                {offersSummary ? `${offersSummary.points} pts` : "Rewards"}
              </p>
              <p className="mt-0.5 text-xs text-cb-muted">
                {offersSummary
                  ? `${offersSummary.couponsCount} active coupons available`
                  : "View coupons & reward points"}
              </p>
            </div>
            <span className="mt-3 text-xs font-semibold text-cb-orange">
              View Offers &rarr;
            </span>
          </Link>

          {/* B. Pickup Pass */}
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
                  <p className="mt-2.5 font-mono text-lg font-bold text-cb-navy">
                    {latestActiveOrder.pickup_code}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-cb-muted">
                    {ORDER_STATUS_LABELS[latestActiveOrder.order_status]} &middot;{" "}
                    {latestActiveOrder.restaurant_name}
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-2.5 text-sm font-bold text-cb-navy">
                    No active pickup order
                  </p>
                  <p className="mt-0.5 text-xs text-cb-muted">
                    QR pass appears once an order is ready
                  </p>
                </>
              )}
            </div>
            <span className="mt-3 text-xs font-semibold text-cb-teal">
              Open Pickup Pass &rarr;
            </span>
          </Link>

          {/* C. Food Preferences */}
          <Link
            href="/student/preferences"
            className="flex flex-col justify-between rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs transition-colors hover:border-cb-orange"
          >
            <div>
              <span className="inline-block rounded-full bg-cb-bg px-2.5 py-0.5 text-[10px] font-bold uppercase text-cb-navy">
                Food Preferences
              </span>
              <p className="mt-2.5 truncate text-sm font-bold capitalize text-cb-navy">
                {prefsLabel}
              </p>
              <p className="mt-0.5 text-xs text-cb-muted">
                Diet, spice, cuisines &amp; meal budget
              </p>
            </div>
            <span className="mt-3 text-xs font-semibold text-cb-orange">
              Edit Preferences &rarr;
            </span>
          </Link>

          {/* D. Available Pickup Slots */}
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
                <p className="mt-2.5 text-xs text-cb-muted">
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

      {/* Popular Categories (Compact Horizontal Strip) */}
      <section aria-label="Food categories" className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-cb-navy">
            Browse by Category
          </h2>
          <Link
            href="/student/food"
            className="text-xs font-semibold text-cb-orange hover:underline"
          >
            All dishes &rarr;
          </Link>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {POPULAR_CATEGORIES.map((category) => (
            <Link
              key={category}
              href={`/student/food?category=${encodeURIComponent(category)}`}
              className="shrink-0 rounded-full border border-cb-grey bg-cb-white px-3.5 py-1.5 text-xs font-semibold text-cb-navy transition-colors hover:border-cb-orange hover:bg-cb-warm-white hover:text-cb-orange"
            >
              {category}
            </Link>
          ))}
        </div>
      </section>

      {/* Personalized Recommendations (Compact 4-Card Row) */}
      {personalizedItems.length > 0 ? (
        <section aria-label="Recommended for you" className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-cb-navy">
                Recommended For You
              </h2>
              <p className="text-[11px] text-cb-muted">
                {recData?.meta?.is_personalized
                  ? "Tailored from your preferences & order history"
                  : "Popular campus picks — customize in Food Preferences"}
              </p>
            </div>
            <Link
              href="/student/preferences"
              className="text-xs font-semibold text-cb-orange hover:underline"
            >
              Tune Prefs &rarr;
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {personalizedItems.map((item) => {
              const qty = getItemQuantity(item.id);
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-cb-grey bg-cb-white p-3.5 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-sm font-bold text-cb-navy">
                        {item.name}
                      </h3>
                      <p className="truncate text-[11px] font-medium text-cb-teal">
                        {item.restaurant_name}
                      </p>
                      <p className="mt-1 line-clamp-1 text-[11px] text-cb-muted">
                        {item.reason}
                      </p>
                    </div>
                    <FoodImage
                      src={item.image_url}
                      alt={item.name}
                      category={item.category}
                      className="h-16 w-16 shrink-0 rounded-xl border border-cb-grey"
                    />
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-cb-grey/70 pt-2.5">
                    <span className="text-sm font-bold text-cb-navy">
                      &#8377;{Number(item.price).toFixed(0)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleAddRecToCart(item)}
                      className="rounded-lg bg-cb-orange px-3 py-1.5 text-[11px] font-bold text-cb-white transition-colors hover:bg-cb-orange-hover"
                    >
                      {qty > 0 ? `Add (${qty})` : "Add to Cart"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Recommended Restaurants (Compact 4-Card Row) */}
      <section aria-label="Recommended restaurants" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-cb-navy">
            Popular Restaurants
          </h2>
          <Link
            href="/student/restaurants"
            className="text-xs font-semibold text-cb-orange hover:underline"
          >
            View all ({initialRestaurants.length}) &rarr;
          </Link>
        </div>
        {initialRestaurants.length === 0 ? (
          <div className="rounded-2xl border border-cb-grey bg-cb-white p-5 text-xs text-cb-muted">
            No active restaurants found right now.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {initialRestaurants.slice(0, 4).map((restaurant) => (
              <RestaurantCard key={restaurant.id} restaurant={restaurant} />
            ))}
          </div>
        )}
      </section>

      {/* Popular Meals (Compact 4-Card Row) */}
      {initialMeals.length > 0 ? (
        <section aria-label="Popular meals" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-cb-navy">Popular Meals</h2>
            <Link
              href="/student/food"
              className="text-xs font-semibold text-cb-orange hover:underline"
            >
              Explore menu &rarr;
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {initialMeals.slice(0, 4).map((meal) => (
              <Link
                key={meal.id}
                href={`/student/restaurants/${meal.restaurant_id}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-cb-grey bg-cb-white p-3.5 shadow-xs transition-colors hover:border-cb-orange"
              >
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-bold text-cb-navy">
                    {meal.name}
                  </h3>
                  <p className="truncate text-[11px] font-medium text-cb-teal">
                    {meal.restaurant_name}
                  </p>
                  <p className="mt-1.5 text-sm font-bold text-cb-orange">
                    &#8377;{Number(meal.price).toFixed(0)}
                  </p>
                </div>
                <FoodImage
                  src={meal.image_url}
                  alt={meal.name}
                  category={meal.category}
                  className="h-16 w-16 shrink-0 rounded-xl border border-cb-grey"
                />
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* Subscriptions & Group Ordering Highlights */}
      <section className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/student/subscriptions"
          className="flex items-center justify-between gap-4 rounded-2xl border border-cb-grey bg-cb-warm-white p-5 transition-colors hover:border-cb-orange"
        >
          <div>
            <span className="inline-block rounded-full bg-cb-white px-2.5 py-0.5 text-[10px] font-bold uppercase text-cb-orange">
              Monthly Dabba
            </span>
            <h3 className="mt-2 text-base font-bold text-cb-navy">
              Weekly &amp; Monthly Meal Plans
            </h3>
            <p className="mt-1 text-xs text-cb-muted">
              Save on daily lunch/dinner with flexible meal skipping &amp;
              pause.
            </p>
          </div>
          <span className="shrink-0 rounded-xl bg-cb-orange px-3.5 py-2 text-xs font-bold text-cb-white">
            Explore &rarr;
          </span>
        </Link>

        <Link
          href="/student/groups"
          className="flex items-center justify-between gap-4 rounded-2xl border border-cb-grey bg-cb-white p-5 transition-colors hover:border-cb-orange"
        >
          <div>
            <span className="inline-block rounded-full bg-cb-teal/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-cb-teal">
              Group Ordering
            </span>
            <h3 className="mt-2 text-base font-bold text-cb-navy">
              Order Together with Friends
            </h3>
            <p className="mt-1 text-xs text-cb-muted">
              Share an invite code, combine carts, and unlock bulk discounts.
            </p>
          </div>
          <span className="shrink-0 rounded-xl border border-cb-grey bg-cb-warm-white px-3.5 py-2 text-xs font-bold text-cb-navy">
            Start &rarr;
          </span>
        </Link>
      </section>
    </div>
  );
}
