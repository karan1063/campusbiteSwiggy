"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { FoodImage } from "@/features/student/components/FoodImage";
import { FoodPreferencesPanel } from "@/features/student/components/FoodPreferencesPanel";
import { useCart } from "@/features/student/context/CartContext";
import type { MenuItemRow } from "@/types/database";
import type {
  DietaryPreference,
  RecommendationFeedbackType,
  RecommendationsPayload,
  RecommendedFoodItem,
  SpicePreference,
} from "@/types/recommendations";

interface RecommendationSectionProps {
  initialRecommendations?: RecommendationsPayload | null;
}

const BUDGET_FILTERS: { label: string; value: string }[] = [
  { label: "Saved / Any", value: "" },
  { label: "≤ ₹100", value: "100" },
  { label: "≤ ₹150", value: "150" },
  { label: "≤ ₹200", value: "200" },
  { label: "≤ ₹300", value: "300" },
];

type SectionTab =
  | "all"
  | "recommended"
  | "previous"
  | "budget"
  | "similar"
  | "trending"
  | "restaurants"
  | "subscriptions";

export function RecommendationSection({
  initialRecommendations = null,
}: RecommendationSectionProps) {
  const { addItem, getItemQuantity } = useCart();
  const [data, setData] = useState<RecommendationsPayload | null>(
    initialRecommendations
  );
  const [loading, setLoading] = useState(!initialRecommendations);
  const [error, setError] = useState<string | null>(null);
  const [budgetFilter, setBudgetFilter] = useState<string>("");
  const [dietaryFilter, setDietaryFilter] = useState<DietaryPreference | "">(
    ""
  );
  const [spiceFilter, setSpiceFilter] = useState<SpicePreference | "">("");
  const [activeTab, setActiveTab] = useState<SectionTab>("all");
  const [showPrefsDrawer, setShowPrefsDrawer] = useState(false);
  const [feedbackBusyId, setFeedbackBusyId] = useState<string | null>(null);
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);

  const fetchRecommendations = useCallback(
    async (
      nextBudget = budgetFilter,
      nextDietary = dietaryFilter,
      nextSpice = spiceFilter
    ) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (nextBudget) params.set("budget", nextBudget);
        if (nextDietary) params.set("dietary", nextDietary);
        if (nextSpice) params.set("spice", nextSpice);
        const query = params.toString();
        const res = await fetch(
          `/api/student/recommendations${query ? `?${query}` : ""}`,
          { cache: "no-store" }
        );
        const payload = (await res.json()) as RecommendationsPayload & {
          error?: string;
        };
        if (!res.ok) {
          setError(payload.error ?? "Failed to load recommendations.");
        } else {
          setData(payload);
        }
      } catch {
        setError("Network error while loading recommendations.");
      } finally {
        setLoading(false);
      }
    },
    [budgetFilter, dietaryFilter, spiceFilter]
  );

  useEffect(() => {
    if (initialRecommendations) return;
    let active = true;
    async function loadInitial() {
      try {
        const res = await fetch("/api/student/recommendations", {
          cache: "no-store",
        });
        const payload = (await res.json()) as RecommendationsPayload & {
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setError(payload.error ?? "Failed to load recommendations.");
        } else {
          setData(payload);
        }
      } catch {
        if (active) {
          setError("Network error while loading recommendations.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    void loadInitial();
    return () => {
      active = false;
    };
  }, [initialRecommendations]);

  async function handleFeedback(
    item: RecommendedFoodItem,
    type: RecommendationFeedbackType
  ) {
    setFeedbackBusyId(item.id);
    setFeedbackNotice(null);
    const effectiveType: RecommendationFeedbackType =
      item.student_feedback_type === type ? "clear" : type;

    try {
      const res = await fetch("/api/student/recommendations/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          menuItemId: item.id,
          feedbackType: effectiveType,
        }),
      });
      if (!res.ok) {
        const errPayload = (await res.json()) as { error?: string };
        setFeedbackNotice(errPayload.error ?? "Could not save feedback.");
      } else {
        if (effectiveType === "hide" || effectiveType === "not_interested") {
          setFeedbackNotice(
            `Removed "${item.name}" from your recommendations.`
          );
        } else if (effectiveType === "like") {
          setFeedbackNotice(`Liked "${item.name}" — boosting similar meals.`);
        } else if (effectiveType === "dislike") {
          setFeedbackNotice(`Disliked "${item.name}" — ranking lowered.`);
        } else {
          setFeedbackNotice(`Cleared feedback for "${item.name}".`);
        }
        await fetchRecommendations();
      }
    } catch {
      setFeedbackNotice("Network error while saving feedback.");
    } finally {
      setFeedbackBusyId(null);
    }
  }

  function handleAddToCart(item: RecommendedFoodItem) {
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

  function renderFoodCard(item: RecommendedFoodItem) {
    const qtyInCart = getItemQuantity(item.id);
    const isBusy = feedbackBusyId === item.id;

    return (
      <div
        key={item.id}
        className="flex flex-col justify-between rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs transition-colors hover:border-cb-orange/60"
      >
        <div>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    item.diet_label === "vegetarian"
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-rose-50 text-rose-700"
                  }`}
                >
                  {item.diet_label === "vegetarian" ? "Veg" : "Non-Veg"}
                </span>
                {item.spice_label !== "balanced" ? (
                  <span className="inline-block rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold capitalize text-amber-800">
                    {item.spice_label}
                  </span>
                ) : null}
                <span
                  className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    item.is_personalized
                      ? "bg-cb-orange/15 text-cb-orange"
                      : "bg-cb-grey/70 text-cb-navy/75"
                  }`}
                >
                  {item.is_personalized ? "Personalized" : "Campus Popular"}
                </span>
              </div>

              <h3 className="mt-2 truncate text-sm font-bold text-cb-navy">
                {item.name}
              </h3>
              <p className="truncate text-xs font-medium text-cb-teal">
                {item.restaurant_name} &middot; {item.category}
              </p>
            </div>

            <FoodImage
              src={item.image_url}
              alt={item.name}
              category={item.category}
              className="aspect-[4/3] w-24 shrink-0 rounded-xl border border-cb-grey"
            />
          </div>

          {item.description ? (
            <p className="mt-2 line-clamp-2 text-xs text-cb-navy/70">
              {item.description}
            </p>
          ) : null}

          <div className="mt-2.5 rounded-lg bg-cb-warm-white px-2.5 py-1.5 text-[11px] font-medium text-cb-navy/80">
            <span className="font-semibold text-cb-orange">Why: </span>
            {item.reason}
          </div>
        </div>

        <div className="mt-3 space-y-2.5 border-t border-cb-grey/60 pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-base font-bold text-cb-navy">
              &#8377;{Number(item.price).toFixed(0)}
            </span>
            <div className="flex items-center gap-1.5">
              <Link
                href={`/student/restaurants/${item.restaurant_id}`}
                className="rounded-lg border border-cb-grey px-2.5 py-1.5 text-[11px] font-semibold text-cb-navy transition-colors hover:border-cb-navy"
              >
                View Menu
              </Link>
              <button
                type="button"
                onClick={() => handleAddToCart(item)}
                className="rounded-lg bg-cb-orange px-3 py-1.5 text-[11px] font-bold text-cb-white transition-colors hover:bg-cb-orange/90"
              >
                {qtyInCart > 0 ? `Add (${qtyInCart} in cart)` : "Add to Cart"}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleFeedback(item, "like")}
                title="Like recommendation"
                className={`rounded-md border px-2 py-1 font-semibold transition-colors ${
                  item.student_feedback_type === "like"
                    ? "border-cb-teal bg-cb-teal text-cb-white"
                    : "border-cb-grey bg-cb-white text-cb-navy/75 hover:border-cb-teal"
                }`}
              >
                Like
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleFeedback(item, "dislike")}
                title="Dislike recommendation"
                className={`rounded-md border px-2 py-1 font-semibold transition-colors ${
                  item.student_feedback_type === "dislike"
                    ? "border-red-500 bg-red-500 text-cb-white"
                    : "border-cb-grey bg-cb-white text-cb-navy/75 hover:border-red-400"
                }`}
              >
                Dislike
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleFeedback(item, "not_interested")}
                title="Not interested"
                className="rounded-md border border-cb-grey bg-cb-white px-2 py-1 font-medium text-cb-navy/65 transition-colors hover:border-cb-navy/40 hover:text-cb-navy"
              >
                Not Interested
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleFeedback(item, "hide")}
                title="Hide recommendation"
                className="rounded-md border border-cb-grey bg-cb-white px-2 py-1 font-medium text-cb-navy/65 transition-colors hover:border-red-300 hover:text-red-600"
              >
                Hide
              </button>
            </div>
            <Link
              href={`/student/food?q=${encodeURIComponent(item.category)}`}
              className="font-semibold text-cb-teal hover:underline"
            >
              Explore similar &rarr;
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const sections = data?.sections;
  const meta = data?.meta;

  const showSection = (tab: SectionTab) =>
    activeTab === "all" || activeTab === tab;

  return (
    <section
      aria-labelledby="smart-recommendations-heading"
      className="space-y-6 rounded-2xl border border-cb-grey bg-cb-warm-white/60 p-5 sm:p-6"
    >
      {/* Header & Status Banner */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="smart-recommendations-heading"
              className="text-xl font-bold text-cb-navy"
            >
              Smart Meal Recommendations
            </h2>
            {meta ? (
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  meta.is_personalized
                    ? "bg-cb-orange/15 text-cb-orange"
                    : "bg-cb-navy/10 text-cb-navy"
                }`}
              >
                {meta.is_personalized
                  ? `Personalized (${meta.history_order_count} past orders)`
                  : "Popular & Preference-Ready"}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-cb-navy/70">
            {meta?.is_personalized
              ? "Ranked deterministically from your order history, saved food preferences, budget, feedback, and campus popularity."
              : "No previous orders yet — showing campus-popular dishes and budget picks. Set your food preferences for tailored results."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPrefsDrawer((prev) => !prev)}
            className="rounded-xl border border-cb-orange bg-cb-white px-3.5 py-2 text-xs font-bold text-cb-orange transition-colors hover:bg-cb-orange hover:text-cb-white"
          >
            {showPrefsDrawer ? "Close Preferences" : "Food Preferences"}
          </button>
          <Link
            href="/student/preferences"
            className="rounded-xl border border-cb-grey bg-cb-white px-3 py-2 text-xs font-semibold text-cb-navy transition-colors hover:border-cb-navy"
          >
            Full Page
          </Link>
          <button
            type="button"
            onClick={() => void fetchRecommendations()}
            disabled={loading}
            className="rounded-xl bg-cb-navy px-3.5 py-2 text-xs font-semibold text-cb-white transition-colors hover:bg-cb-navy/90 disabled:opacity-50"
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      {/* Inline Preferences Editor */}
      {showPrefsDrawer && data?.preferences ? (
        <FoodPreferencesPanel
          compact
          initialPreferences={data.preferences}
          onSaved={() => {
            setShowPrefsDrawer(false);
            void fetchRecommendations();
          }}
        />
      ) : null}

      {/* Interactive Quick Filters (Budget, Dietary, Spice) */}
      <div className="flex flex-col gap-3 rounded-xl border border-cb-grey bg-cb-white p-3.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wide text-cb-navy/60">
            Budget:
          </span>
          {BUDGET_FILTERS.map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => {
                setBudgetFilter(opt.value);
                void fetchRecommendations(opt.value, dietaryFilter, spiceFilter);
              }}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                budgetFilter === opt.value
                  ? "bg-cb-teal text-cb-white"
                  : "bg-cb-warm-white text-cb-navy/80 hover:bg-cb-grey/60"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Dietary filter"
            value={dietaryFilter}
            onChange={(e) => {
              const val = e.target.value as DietaryPreference | "";
              setDietaryFilter(val);
              void fetchRecommendations(budgetFilter, val, spiceFilter);
            }}
            className="rounded-lg border border-cb-grey bg-cb-warm-white/60 px-2.5 py-1.5 text-xs font-semibold text-cb-navy outline-none focus:border-cb-orange"
          >
            <option value="">Diet: Saved ({meta?.effective_dietary ?? "any"})</option>
            <option value="any">Diet: All</option>
            <option value="vegetarian">Diet: Vegetarian</option>
            <option value="non_vegetarian">Diet: Non-Vegetarian</option>
            <option value="jain">Diet: Jain</option>
          </select>

          <select
            aria-label="Spice filter"
            value={spiceFilter}
            onChange={(e) => {
              const val = e.target.value as SpicePreference | "";
              setSpiceFilter(val);
              void fetchRecommendations(budgetFilter, dietaryFilter, val);
            }}
            className="rounded-lg border border-cb-grey bg-cb-warm-white/60 px-2.5 py-1.5 text-xs font-semibold text-cb-navy outline-none focus:border-cb-orange"
          >
            <option value="">Spice: Saved ({meta?.effective_spice ?? "any"})</option>
            <option value="any">Spice: Any</option>
            <option value="mild">Spice: Mild</option>
            <option value="spicy">Spice: Spicy</option>
          </select>
        </div>
      </div>

      {/* Category Switcher */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            ["all", "All Sections"],
            ["recommended", "A. Recommended For You"],
            ["previous", "B. Previous Orders"],
            ["budget", "C. Within Budget"],
            ["similar", "D. Similar Meals"],
            ["trending", "E. Trending on Campus"],
            ["restaurants", "F. New Restaurants"],
            ["subscriptions", "G. Dabba Plans"],
          ] as [SectionTab, string][]
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
              activeTab === key
                ? "border-cb-navy bg-cb-navy text-cb-white"
                : "border-cb-grey bg-cb-white text-cb-navy/80 hover:border-cb-navy/50"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {feedbackNotice ? (
        <div
          role="status"
          className="rounded-xl border border-cb-teal/40 bg-cb-teal/10 px-4 py-2.5 text-xs font-semibold text-cb-teal"
        >
          {feedbackNotice}
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-700">
          {error}
        </div>
      ) : null}

      {loading && !sections ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-44 animate-pulse rounded-2xl border border-cb-grey bg-cb-white"
            />
          ))}
        </div>
      ) : sections ? (
        <div className="space-y-8">
          {/* A. Recommended For You */}
          {showSection("recommended") ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-cb-navy">
                  Recommended For You
                </h3>
                <span className="text-[11px] font-medium text-cb-navy/60">
                  Deterministic Score (Prefs 25 + History 30 + Budget 20 + Popularity 15 + Feedback)
                </span>
              </div>
              {sections.recommendedForYou.length === 0 ? (
                <div className="rounded-xl border border-cb-grey bg-cb-white p-5 text-xs text-cb-navy/70">
                  No available meals match your active filters/exclusions. Try
                  widening your budget or dietary preference.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {sections.recommendedForYou.slice(0, 6).map(renderFoodCard)}
                </div>
              )}
            </div>
          ) : null}

          {/* B. Based on Your Previous Orders */}
          {showSection("previous") ? (
            <div className="space-y-3">
              <h3 className="text-base font-bold text-cb-navy">
                Based on Your Previous Orders
              </h3>
              {sections.basedOnPreviousOrders.length === 0 ? (
                <div className="rounded-xl border border-cb-grey bg-cb-white p-5 text-xs text-cb-navy/70">
                  You haven&apos;t placed any orders yet. Once you order meals,
                  your favorites and repeat picks will appear here.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {sections.basedOnPreviousOrders.slice(0, 6).map(renderFoodCard)}
                </div>
              )}
            </div>
          ) : null}

          {/* C. Within Your Budget */}
          {showSection("budget") ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-cb-navy">
                  Within Your Budget (
                  {meta?.effective_budget != null
                    ? `≤ ₹${Number(meta.effective_budget).toFixed(0)}`
                    : "≤ ₹150 Default"}
                  )
                </h3>
                <span className="text-[11px] text-cb-navy/60">
                  Actual menu prices &middot; strictly within budget
                </span>
              </div>
              {sections.withinYourBudget.length === 0 ? (
                <div className="rounded-xl border border-cb-grey bg-cb-white p-5 text-xs text-cb-navy/70">
                  No available items found at or below{" "}
                  {meta?.effective_budget != null
                    ? `₹${Number(meta.effective_budget).toFixed(0)}`
                    : "₹150"}
                  .
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {sections.withinYourBudget.slice(0, 6).map(renderFoodCard)}
                </div>
              )}
            </div>
          ) : null}

          {/* D. Similar Meals You May Like */}
          {showSection("similar") ? (
            <div className="space-y-3">
              <h3 className="text-base font-bold text-cb-navy">
                Similar Meals You May Like
              </h3>
              {sections.similarMealsYouMayLike.length === 0 ? (
                <div className="rounded-xl border border-cb-grey bg-cb-white p-5 text-xs text-cb-navy/70">
                  Like a meal or place an order to unlock similar dish
                  suggestions.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {sections.similarMealsYouMayLike.slice(0, 6).map(renderFoodCard)}
                </div>
              )}
            </div>
          ) : null}

          {/* E. Trending on Campus */}
          {showSection("trending") ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-cb-navy">
                  Trending on Campus
                </h3>
                <span className="rounded-full bg-cb-grey/70 px-2.5 py-0.5 text-[10px] font-semibold text-cb-navy/75">
                  Generic Campus-Wide Popularity
                </span>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {sections.trendingOnCampus.slice(0, 6).map(renderFoodCard)}
              </div>
            </div>
          ) : null}

          {/* F. New Restaurants to Explore */}
          {showSection("restaurants") ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-cb-navy">
                  New Restaurants to Explore
                </h3>
                <Link
                  href="/student/restaurants"
                  className="text-xs font-semibold text-cb-orange hover:underline"
                >
                  Browse all &rarr;
                </Link>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {sections.newRestaurantsToExplore.map((rest) => (
                  <Link
                    key={rest.id}
                    href={`/student/restaurants/${rest.id}`}
                    className="flex flex-col justify-between rounded-2xl border border-cb-grey bg-cb-white p-4 transition-colors hover:border-cb-orange"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-cb-teal/10 px-2.5 py-0.5 text-[10px] font-bold text-cb-teal">
                          {rest.cuisine}
                        </span>
                        <span className="text-[11px] font-medium text-cb-navy/60">
                          {rest.available_item_count} dishes
                        </span>
                      </div>
                      <h4 className="mt-2 text-sm font-bold text-cb-navy">
                        {rest.name}
                      </h4>
                      <p className="mt-1 line-clamp-2 text-xs text-cb-navy/70">
                        {rest.description}
                      </p>
                    </div>
                    <span className="mt-3 text-xs font-semibold text-cb-orange">
                      {rest.previously_ordered
                        ? "Order again →"
                        : "Try something new →"}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ) : null}

          {/* G. Recommended Subscription Plans */}
          {showSection("subscriptions") ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-cb-navy">
                  Recommended Subscription Plans
                </h3>
                <Link
                  href="/student/subscriptions"
                  className="text-xs font-semibold text-cb-orange hover:underline"
                >
                  All Dabba Plans &rarr;
                </Link>
              </div>
              {sections.recommendedSubscriptionPlans.length === 0 ? (
                <div className="rounded-xl border border-cb-grey bg-cb-white p-5 text-xs text-cb-navy/70">
                  No active subscription plans available right now.
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {sections.recommendedSubscriptionPlans.map((plan) => (
                    <Link
                      key={plan.id}
                      href="/student/subscriptions"
                      className="flex flex-col justify-between rounded-2xl border border-cb-grey bg-cb-white p-4 transition-colors hover:border-cb-teal"
                    >
                      <div>
                        <span className="inline-block rounded-full bg-cb-orange/15 px-2.5 py-0.5 text-[10px] font-bold uppercase text-cb-orange">
                          {plan.meal_type.replaceAll("_", " ")}
                        </span>
                        <h4 className="mt-2 text-sm font-bold text-cb-navy">
                          {plan.name}
                        </h4>
                        <p className="text-xs font-medium text-cb-teal">
                          {plan.restaurant_name}
                        </p>
                        <p className="mt-1.5 text-[11px] text-cb-navy/70">
                          {plan.meals_included} meals &middot; {plan.duration_days} days
                          (&#8377;{Number(plan.per_meal_price).toFixed(0)}/meal)
                        </p>
                        <p className="mt-2 rounded-lg bg-cb-warm-white px-2 py-1 text-[11px] font-medium text-cb-navy/80">
                          {plan.reason}
                        </p>
                      </div>
                      <div className="mt-3 flex items-center justify-between border-t border-cb-grey/60 pt-2.5">
                        <span className="text-sm font-bold text-cb-navy">
                          &#8377;{Number(plan.price).toFixed(0)}
                        </span>
                        <span className="text-xs font-semibold text-cb-orange">
                          View Plan &rarr;
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
