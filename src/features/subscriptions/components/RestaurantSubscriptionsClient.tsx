"use client";

import { useState, type FormEvent } from "react";
import type {
  MealType,
  RestaurantRow,
  SubscriptionPlanRow,
} from "@/types/database";

export interface RestaurantSubSummary {
  active_subscribers: number;
  paused_subscriptions: number;
  today_lunch_meals: number;
  today_dinner_meals: number;
  upcoming_scheduled_meals: number;
  skipped_meals: number;
  subscriptions: Array<{
    id: string;
    plan_name: string;
    meal_type: MealType;
    start_date: string;
    end_date: string;
    status: string;
    pickup_start_time: string | null;
    pickup_end_time: string | null;
  }>;
  schedule_by_date: Array<{
    meal_date: string;
    meal_slot: "lunch" | "dinner";
    scheduled_count: number;
    skipped_count: number;
  }>;
}

interface RestaurantSubscriptionsClientProps {
  restaurants: RestaurantRow[];
  initialRestaurantId: string | null;
  initialPlans: SubscriptionPlanRow[];
  initialSummary: RestaurantSubSummary | null;
  initialError: string | null;
}

export function RestaurantSubscriptionsClient({
  restaurants,
  initialRestaurantId,
  initialPlans,
  initialSummary,
  initialError,
}: RestaurantSubscriptionsClientProps) {
  const [selectedRestId, setSelectedRestId] = useState(
    initialRestaurantId ?? ""
  );
  const [plans, setPlans] = useState<SubscriptionPlanRow[]>(initialPlans);
  const [summary, setSummary] = useState<RestaurantSubSummary | null>(
    initialSummary
  );
  const [error, setError] = useState<string | null>(initialError);
  const [isLoading, setIsLoading] = useState(false);

  // Plan modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planName, setPlanName] = useState("");
  const [planDesc, setPlanDesc] = useState("");
  const [mealType, setMealType] = useState<MealType>("lunch");
  const [durationDays, setDurationDays] = useState<7 | 14 | 30>(30);
  const [planPrice, setPlanPrice] = useState("");
  const [supportedOptions, setSupportedOptions] = useState(
    "Standard Campus Dabba"
  );
  const [isActive, setIsActive] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function loadForRestaurant(restId: string) {
    setSelectedRestId(restId);
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/restaurant/subscriptions?restaurantId=${encodeURIComponent(restId)}`,
        { cache: "no-store" }
      );
      const payload = (await res.json()) as {
        plans?: SubscriptionPlanRow[];
        summary?: RestaurantSubSummary;
        error?: string;
      };
      if (!res.ok) throw new Error(payload.error ?? "Failed to load data.");
      setPlans(payload.plans ?? []);
      setSummary(payload.summary ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data.");
    } finally {
      setIsLoading(false);
    }
  }

  function openNewPlan() {
    setEditingPlanId(null);
    setPlanName("");
    setPlanDesc("");
    setMealType("lunch");
    setDurationDays(30);
    setPlanPrice("");
    setSupportedOptions("Standard Campus Dabba");
    setIsActive(true);
    setFormError(null);
    setModalOpen(true);
  }

  function openEditPlan(plan: SubscriptionPlanRow) {
    setEditingPlanId(plan.id);
    setPlanName(plan.name);
    setPlanDesc(plan.description);
    setMealType(plan.meal_type);
    setDurationDays((plan.duration_days as 7 | 14 | 30) || 30);
    setPlanPrice(String(plan.price));
    setSupportedOptions(plan.supported_options);
    setIsActive(plan.is_active);
    setFormError(null);
    setModalOpen(true);
  }

  async function handleSavePlan(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSaving || !selectedRestId) return;
    setFormError(null);
    const priceNum = Number(planPrice);
    if (!planName.trim() || !Number.isFinite(priceNum) || priceNum <= 0) {
      setFormError("Plan name and a positive price are required.");
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/restaurant/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: selectedRestId,
          planId: editingPlanId,
          name: planName.trim(),
          description: planDesc.trim(),
          mealType,
          durationDays,
          price: priceNum,
          supportedOptions: supportedOptions.trim(),
          isActive,
        }),
      });
      const payload = (await res.json()) as {
        plan?: SubscriptionPlanRow;
        error?: string;
      };
      if (!res.ok || !payload.plan) {
        setFormError(payload.error ?? "Unable to save plan.");
        return;
      }
      setModalOpen(false);
      await loadForRestaurant(selectedRestId);
    } catch {
      setFormError("Network error while saving plan.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleTogglePlan(plan: SubscriptionPlanRow) {
    await fetch("/api/restaurant/subscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        restaurantId: selectedRestId,
        planId: plan.id,
        name: plan.name,
        description: plan.description,
        mealType: plan.meal_type,
        durationDays: plan.duration_days,
        price: Number(plan.price),
        supportedOptions: plan.supported_options,
        isActive: !plan.is_active,
      }),
    });
    await loadForRestaurant(selectedRestId);
  }

  if (restaurants.length === 0) {
    return (
      <div className="rounded-2xl border border-cb-grey bg-cb-white p-8 text-center">
        <p className="text-base font-bold text-cb-navy">
          No restaurant assigned to this owner account
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-cb-navy">
            Dabba Subscription Management
          </h1>
          <p className="text-xs text-cb-navy/65">
            Manage recurring meal plans and track daily subscriber meal demand
          </p>
        </div>
        <button
          type="button"
          onClick={openNewPlan}
          className="rounded-xl bg-cb-orange px-4 py-2 text-xs font-semibold text-cb-white hover:bg-cb-orange/90"
        >
          + Create Subscription Plan
        </button>
      </div>

      {restaurants.length > 1 ? (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-cb-grey bg-cb-white p-4">
          <label
            htmlFor="sub-rest-select"
            className="text-xs font-semibold text-cb-navy"
          >
            Restaurant:
          </label>
          <select
            id="sub-rest-select"
            value={selectedRestId}
            onChange={(e) => void loadForRestaurant(e.target.value)}
            className="flex-1 rounded-xl border border-cb-grey bg-cb-warm-white/60 px-3 py-2 text-sm font-semibold text-cb-navy sm:max-w-md"
          >
            {restaurants.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-700">
          {error}
        </div>
      ) : null}

      {isLoading ? (
        <div className="h-32 animate-pulse rounded-2xl bg-cb-white" />
      ) : summary ? (
        <>
          <section className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              ["Active Subscribers", summary.active_subscribers],
              ["Today Lunch Meals", summary.today_lunch_meals],
              ["Today Dinner Meals", summary.today_dinner_meals],
              ["Upcoming Scheduled", summary.upcoming_scheduled_meals],
              ["Skipped Meals", summary.skipped_meals],
              ["Paused Subs", summary.paused_subscriptions],
            ].map(([label, val]) => (
              <div
                key={String(label)}
                className="rounded-2xl border border-cb-grey bg-cb-white p-4"
              >
                <p className="text-[11px] font-medium text-cb-navy/65">
                  {label}
                </p>
                <p className="mt-1 text-xl font-bold text-cb-navy">{val}</p>
              </div>
            ))}
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-cb-grey bg-cb-white p-5">
              <h2 className="text-base font-bold text-cb-navy">
                Meal Preparation Schedule
              </h2>
              {summary.schedule_by_date.length === 0 ? (
                <p className="mt-3 text-xs text-cb-navy/65">
                  No upcoming subscription meals scheduled.
                </p>
              ) : (
                <div className="mt-3 max-h-64 space-y-2 overflow-y-auto text-xs">
                  {summary.schedule_by_date.map((row) => (
                    <div
                      key={`${row.meal_date}-${row.meal_slot}`}
                      className="flex items-center justify-between rounded-xl border border-cb-grey/70 bg-cb-warm-white/40 px-3.5 py-2"
                    >
                      <span className="font-semibold capitalize text-cb-navy">
                        {row.meal_date} &middot; {row.meal_slot}
                      </span>
                      <div className="flex gap-3">
                        <span className="font-bold text-cb-teal">
                          {row.scheduled_count} to prep
                        </span>
                        <span className="text-cb-navy/60">
                          {row.skipped_count} skipped
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-cb-grey bg-cb-white p-5">
              <h2 className="text-base font-bold text-cb-navy">
                Subscription Records ({summary.subscriptions.length})
              </h2>
              {summary.subscriptions.length === 0 ? (
                <p className="mt-3 text-xs text-cb-navy/65">
                  No student subscriptions for this restaurant yet.
                </p>
              ) : (
                <div className="mt-3 max-h-64 space-y-2 overflow-y-auto text-xs">
                  {summary.subscriptions.map((sub) => (
                    <div
                      key={sub.id}
                      className="flex items-center justify-between rounded-xl border border-cb-grey/70 bg-cb-warm-white/40 px-3.5 py-2"
                    >
                      <div>
                        <p className="font-bold text-cb-navy">
                          {sub.plan_name}
                        </p>
                        <p className="text-[11px] text-cb-navy/65">
                          {sub.start_date} &rarr; {sub.end_date} &middot;{" "}
                          {sub.pickup_start_time?.slice(0, 5) ?? "12:00"}
                        </p>
                      </div>
                      <span className="rounded-full bg-cb-teal/15 px-2.5 py-0.5 text-[11px] font-semibold capitalize text-cb-teal">
                        {sub.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        </>
      ) : null}

      {/* Restaurant Plans */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-cb-navy">
          Your Subscription Plans ({plans.length})
        </h2>
        {plans.length === 0 ? (
          <div className="rounded-2xl border border-cb-grey bg-cb-white p-8 text-center text-xs text-cb-navy/65">
            No subscription plans configured for this restaurant yet.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className="flex flex-col justify-between rounded-2xl border border-cb-grey bg-cb-white p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-bold text-cb-navy">
                      {plan.name}
                    </h3>
                    <span className="text-sm font-bold text-cb-orange">
                      &#8377;{Number(plan.price).toFixed(2)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-cb-navy/70">
                    {plan.duration_days} days &middot; {plan.meal_type} &middot;{" "}
                    {plan.meals_included} meals
                  </p>
                  <p className="mt-1 text-xs text-cb-navy/60">
                    {plan.description}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-cb-grey/60 pt-2.5">
                  <button
                    type="button"
                    onClick={() => void handleTogglePlan(plan)}
                    className={`rounded-full px-3 py-1 text-[11px] font-semibold ${
                      plan.is_active
                        ? "bg-cb-teal/15 text-cb-teal"
                        : "bg-cb-grey text-cb-navy/70"
                    }`}
                  >
                    {plan.is_active ? "Active" : "Inactive"}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditPlan(plan)}
                    className="rounded-lg border border-cb-grey px-3 py-1 text-xs font-semibold text-cb-navy hover:border-cb-orange"
                  >
                    Edit Plan
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {modalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-cb-navy/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-cb-navy">
              {editingPlanId
                ? "Edit Subscription Plan"
                : "Create Subscription Plan"}
            </h2>
            <form onSubmit={handleSavePlan} className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={planName}
                onChange={(e) => setPlanName(e.target.value)}
                placeholder="Plan Name (e.g., Monthly Veg Lunch)"
                className="w-full rounded-xl border border-cb-grey px-3 py-2 text-sm outline-none focus:border-cb-orange"
              />
              <textarea
                rows={2}
                value={planDesc}
                onChange={(e) => setPlanDesc(e.target.value)}
                placeholder="Description"
                className="w-full rounded-xl border border-cb-grey px-3 py-2 text-sm outline-none focus:border-cb-orange"
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value as MealType)}
                  className="rounded-xl border border-cb-grey px-2 py-2 text-xs font-semibold"
                >
                  <option value="lunch">Lunch</option>
                  <option value="dinner">Dinner</option>
                  <option value="lunch_and_dinner">Lunch + Dinner</option>
                </select>
                <select
                  value={durationDays}
                  onChange={(e) =>
                    setDurationDays(Number(e.target.value) as 7 | 14 | 30)
                  }
                  className="rounded-xl border border-cb-grey px-2 py-2 text-xs font-semibold"
                >
                  <option value={7}>7 Days</option>
                  <option value={14}>14 Days</option>
                  <option value={30}>30 Days</option>
                </select>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  value={planPrice}
                  onChange={(e) => setPlanPrice(e.target.value)}
                  placeholder="Price (INR)"
                  className="rounded-xl border border-cb-grey px-2.5 py-2 text-xs outline-none focus:border-cb-orange"
                />
              </div>
              <input
                type="text"
                value={supportedOptions}
                onChange={(e) => setSupportedOptions(e.target.value)}
                placeholder="Supported meal options"
                className="w-full rounded-xl border border-cb-grey px-3 py-2 text-sm outline-none focus:border-cb-orange"
              />
              <label className="inline-flex items-center gap-2 text-xs font-semibold">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
                Plan Active for Students
              </label>
              {formError ? (
                <p className="text-xs font-medium text-red-600">{formError}</p>
              ) : null}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-xl border border-cb-grey px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-xl bg-cb-orange px-4 py-2 text-xs font-semibold text-cb-white"
                >
                  {isSaving ? "Saving..." : "Save Plan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
