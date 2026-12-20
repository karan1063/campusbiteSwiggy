"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  PaymentMethod,
  PickupSlotRow,
  StudentSubscriptionFull,
  StudentSubscriptionMeal,
  SubscriptionPlanRow,
  SubscriptionStatus,
} from "@/types/database";

interface StudentSubscriptionsClientProps {
  initialPlans: SubscriptionPlanRow[];
  initialSubscriptions: StudentSubscriptionFull[];
  initialSlots: PickupSlotRow[];
  initialError: string | null;
}

const MEAL_TYPE_LABELS: Record<string, string> = {
  lunch: "Daily Lunch",
  dinner: "Daily Dinner",
  lunch_and_dinner: "Lunch + Dinner",
};

const SUB_STATUS_STYLES: Record<SubscriptionStatus, string> = {
  active: "bg-cb-teal/15 text-cb-teal",
  paused: "bg-amber-100 text-amber-800",
  expired: "bg-cb-grey text-cb-navy/75",
  cancelled: "bg-red-100 text-red-700",
};

export function StudentSubscriptionsClient({
  initialPlans,
  initialSubscriptions,
  initialSlots,
  initialError,
}: StudentSubscriptionsClientProps) {
  const [plans, setPlans] = useState<SubscriptionPlanRow[]>(initialPlans);
  const [subscriptions, setSubscriptions] =
    useState<StudentSubscriptionFull[]>(initialSubscriptions);
  const [slots] = useState<PickupSlotRow[]>(
    initialSlots.filter((s) => s.is_active && s.capacity - s.current_bookings > 0)
  );
  const [error, setError] = useState<string | null>(initialError);

  const [activeTab, setActiveTab] = useState<"discover" | "manage">(
    initialSubscriptions.length > 0 ? "manage" : "discover"
  );
  const [statusFilter, setStatusFilter] = useState<
    "all" | SubscriptionStatus
  >("all");
  const [expandedSubId, setExpandedSubId] = useState<string | null>(
    initialSubscriptions[0]?.id ?? null
  );

  // Booking modal state
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlanRow | null>(
    null
  );
  const [startDate, setStartDate] = useState(
    () => new Date().toISOString().slice(0, 10)
  );
  const [selectedSlotId, setSelectedSlotId] = useState(slots[0]?.id ?? "");
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("upi_simulated");
  const [isBooking, setIsBooking] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);
  const [confirmedSubId, setConfirmedSubId] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string | null>(null);

  // Skip / Pause modals
  const [skipTarget, setSkipTarget] = useState<StudentSubscriptionMeal | null>(
    null
  );
  const [skipReason, setSkipReason] = useState("");
  const [pauseTarget, setPauseTarget] =
    useState<StudentSubscriptionFull | null>(null);
  const [pauseUntil, setPauseUntil] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    idempotencyKeyRef.current =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `sub-${Date.now()}`;
  }, [selectedPlan]);

  const reloadAll = useCallback(async () => {
    try {
      const res = await fetch("/api/subscriptions", { cache: "no-store" });
      const payload = (await res.json()) as {
        plans?: SubscriptionPlanRow[];
        subscriptions?: StudentSubscriptionFull[];
        error?: string;
      };
      if (!res.ok) throw new Error(payload.error ?? "Failed to load data.");
      setPlans(payload.plans ?? []);
      setSubscriptions(payload.subscriptions ?? []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load data.");
    }
  }, []);

  async function handleConfirmSubscription() {
    if (!selectedPlan || isBooking) return;
    setBookingError(null);
    if (!selectedSlotId) {
      setBookingError("Please select an available pickup slot.");
      return;
    }

    setIsBooking(true);
    try {
      const res = await fetch("/api/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: selectedPlan.id,
          pickupSlotId: selectedSlotId,
          startDate,
          paymentMethod,
          idempotencyKey: idempotencyKeyRef.current,
        }),
      });
      const payload = (await res.json()) as {
        subscription_id?: string;
        error?: string;
      };
      if (!res.ok || !payload.subscription_id) {
        setBookingError(payload.error ?? "Unable to create subscription.");
        return;
      }

      setConfirmedSubId(payload.subscription_id);
      setSelectedPlan(null);
      setActiveTab("manage");
      setExpandedSubId(payload.subscription_id);
      await reloadAll();
    } catch {
      setBookingError("Network error while creating subscription.");
    } finally {
      setIsBooking(false);
    }
  }

  async function handleConfirmSkip() {
    if (!skipTarget || actionBusy) return;
    setActionBusy(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/subscriptions/meals/${skipTarget.id}/skip`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: skipReason }),
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        setActionError(payload.error ?? "Unable to skip meal.");
        return;
      }
      setSkipTarget(null);
      setSkipReason("");
      await reloadAll();
    } catch {
      setActionError("Network error while skipping meal.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleConfirmPause() {
    if (!pauseTarget || actionBusy) return;
    setActionBusy(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/subscriptions/${pauseTarget.id}/pause`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pauseUntil: pauseUntil || null }),
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        setActionError(payload.error ?? "Unable to pause subscription.");
        return;
      }
      setPauseTarget(null);
      setPauseUntil("");
      await reloadAll();
    } catch {
      setActionError("Network error while pausing subscription.");
    } finally {
      setActionBusy(false);
    }
  }

  async function handleResume(subId: string) {
    if (actionBusy) return;
    setActionBusy(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/subscriptions/${subId}/resume`, {
        method: "POST",
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        setActionError(payload.error ?? "Unable to resume subscription.");
        return;
      }
      await reloadAll();
    } catch {
      setActionError("Network error while resuming subscription.");
    } finally {
      setActionBusy(false);
    }
  }

  const filteredSubs = useMemo(
    () =>
      subscriptions.filter((s) =>
        statusFilter === "all" ? true : s.status === statusFilter
      ),
    [subscriptions, statusFilter]
  );

  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/student"
            className="text-xs font-semibold text-cb-orange hover:underline"
          >
            &larr; Back to Student Dashboard
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-cb-navy">
            Monthly Dabba &amp; Meal Subscriptions
          </h1>
          <p className="text-xs text-cb-navy/65">
            Subscribe to recurring lunch &amp; dinner plans with CampusBite Hub
            pickup
          </p>
        </div>

        <div className="flex rounded-xl border border-cb-grey bg-cb-white p-1">
          <button
            type="button"
            onClick={() => setActiveTab("discover")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === "discover"
                ? "bg-cb-orange text-cb-white"
                : "text-cb-navy/75 hover:text-cb-navy"
            }`}
          >
            Browse Plans ({plans.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("manage")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === "manage"
                ? "bg-cb-orange text-cb-white"
                : "text-cb-navy/75 hover:text-cb-navy"
            }`}
          >
            My Subscriptions ({subscriptions.length})
          </button>
        </div>
      </div>

      {confirmedSubId ? (
        <div
          role="status"
          className="rounded-2xl border border-cb-teal bg-cb-teal/10 p-4"
        >
          <p className="text-sm font-bold text-cb-teal">
            Subscription confirmed! (Demo Payment Recorded)
          </p>
          <p className="mt-1 text-xs text-cb-navy/80">
            Subscription ID:{" "}
            <span className="font-mono font-semibold">{confirmedSubId}</span>.
            Your scheduled meals are ready below.
          </p>
        </div>
      ) : null}

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-red-700"
        >
          {actionError}
        </div>
      ) : null}

      {activeTab === "discover" ? (
        plans.length === 0 ? (
          <div className="rounded-2xl border border-cb-grey bg-cb-white p-10 text-center">
            <p className="text-sm font-bold text-cb-navy">
              No active subscription plans available yet
            </p>
            <p className="mt-1 text-xs text-cb-navy/65">
              Participating restaurants can publish meal plans from their owner
              dashboard.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-cb-grey bg-cb-white shadow-xs"
              >
                <div>
                  <div className="relative h-32 w-full bg-cb-warm-white">
                    {plan.restaurant_image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={plan.restaurant_image}
                        alt={plan.restaurant_name ?? "Restaurant"}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-cb-navy/75 via-cb-navy/20 to-transparent" />
                    <span className="absolute bottom-2.5 left-3 text-xs font-bold text-cb-white">
                      {plan.restaurant_name}
                    </span>
                    <span className="absolute top-2.5 right-3 rounded-full bg-cb-teal px-2.5 py-0.5 text-[10px] font-semibold text-cb-white">
                      {MEAL_TYPE_LABELS[plan.meal_type] ?? plan.meal_type}
                    </span>
                  </div>

                  <div className="p-4">
                    <h2 className="text-base font-bold text-cb-navy">
                      {plan.name}
                    </h2>
                    <p className="mt-1 text-xs text-cb-navy/70">
                      {plan.description}
                    </p>
                    <div className="mt-3 space-y-1 rounded-xl bg-cb-warm-white/70 p-3 text-xs">
                      <p>
                        <span className="font-semibold text-cb-navy">
                          Duration:
                        </span>{" "}
                        {plan.duration_days} days ({plan.meals_included} meals)
                      </p>
                      <p>
                        <span className="font-semibold text-cb-navy">
                          Options:
                        </span>{" "}
                        {plan.supported_options}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-cb-grey/70 px-4 py-3">
                  <div>
                    <p className="text-[11px] text-cb-navy/60">Total Plan Price</p>
                    <p className="text-lg font-bold text-cb-navy">
                      &#8377;{Number(plan.price).toFixed(2)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPlan(plan);
                      setBookingError(null);
                    }}
                    className="rounded-xl bg-cb-orange px-4 py-2 text-xs font-semibold text-cb-white hover:bg-cb-orange/90"
                  >
                    Subscribe &rarr;
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(["all", "active", "paused", "expired", "cancelled"] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize ${
                    statusFilter === st
                      ? "bg-cb-navy text-cb-white"
                      : "border border-cb-grey bg-cb-white text-cb-navy/80 hover:border-cb-orange"
                  }`}
                >
                  {st}
                </button>
              )
            )}
          </div>

          {filteredSubs.length === 0 ? (
            <div className="rounded-2xl border border-cb-grey bg-cb-white p-10 text-center">
              <p className="text-sm font-bold text-cb-navy">
                No subscriptions in this view
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("discover")}
                className="mt-4 rounded-xl bg-cb-orange px-4 py-2 text-xs font-semibold text-cb-white"
              >
                Browse Meal Plans
              </button>
            </div>
          ) : (
            filteredSubs.map((sub) => {
              const isExpanded = expandedSubId === sub.id;
              const remainingMeals = sub.meals.filter(
                (m) => m.meal_status === "scheduled" && m.meal_date >= todayIso
              );
              const todaysMeals = sub.meals.filter(
                (m) => m.meal_date === todayIso
              );

              return (
                <div
                  key={sub.id}
                  className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-cb-grey/70 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-bold text-cb-navy">
                          {sub.plan_name}
                        </h2>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                            SUB_STATUS_STYLES[sub.status]
                          }`}
                        >
                          {sub.status}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs font-semibold text-cb-orange">
                        {sub.restaurant_name} &middot;{" "}
                        {MEAL_TYPE_LABELS[sub.meal_type] ?? sub.meal_type}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-cb-navy/55">
                        ID: {sub.id}
                      </p>
                    </div>

                    <div className="text-right text-xs">
                      <p className="text-base font-bold text-cb-navy">
                        &#8377;{Number(sub.price).toFixed(2)}
                      </p>
                      <p className="text-cb-navy/65">
                        {sub.start_date} &rarr; {sub.end_date}
                      </p>
                      <p className="text-cb-teal">
                        {remainingMeals.length} scheduled meals left
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="text-cb-navy/75">
                      Pickup Slot:{" "}
                      <span className="font-semibold text-cb-navy">
                        {sub.pickup_start_time?.slice(0, 5) ?? "12:00"}&ndash;
                        {sub.pickup_end_time?.slice(0, 5) ?? "12:30"}
                      </span>{" "}
                      &middot; Today&apos;s meals:{" "}
                      <span className="font-semibold">
                        {todaysMeals.length > 0
                          ? todaysMeals
                              .map((m) => `${m.meal_slot} (${m.meal_status})`)
                              .join(", ")
                          : "None"}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {sub.status === "active" ? (
                        <button
                          type="button"
                          onClick={() => {
                            setPauseTarget(sub);
                            setPauseUntil("");
                            setActionError(null);
                          }}
                          className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                        >
                          Pause
                        </button>
                      ) : null}

                      {sub.status === "paused" ? (
                        <button
                          type="button"
                          disabled={actionBusy}
                          onClick={() => void handleResume(sub.id)}
                          className="rounded-xl bg-cb-teal px-3 py-1.5 text-xs font-semibold text-cb-white hover:bg-cb-teal/90"
                        >
                          Resume
                        </button>
                      ) : null}

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedSubId(isExpanded ? null : sub.id)
                        }
                        className="rounded-xl border border-cb-grey px-3 py-1.5 text-xs font-semibold text-cb-navy hover:border-cb-orange"
                      >
                        {isExpanded
                          ? "Hide Schedule & History"
                          : "Meal Calendar & History"}
                      </button>
                    </div>
                  </div>

                  {isExpanded ? (
                    <div className="mt-4 grid gap-4 border-t border-cb-grey/70 pt-4 lg:grid-cols-3">
                      <div className="lg:col-span-2">
                        <h3 className="text-xs font-bold uppercase tracking-wide text-cb-navy/75">
                          Meal Schedule (Skip cutoff: {sub.skip_cutoff_hours}h
                          before pickup)
                        </h3>
                        <div className="mt-2 grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2">
                          {sub.meals.map((meal) => {
                            const canSkip =
                              sub.status === "active" &&
                              meal.meal_status === "scheduled" &&
                              meal.meal_date >= todayIso;
                            return (
                              <div
                                key={meal.id}
                                className="flex items-center justify-between gap-2 rounded-xl border border-cb-grey/80 bg-cb-warm-white/50 p-2.5 text-xs"
                              >
                                <div>
                                  <p className="font-semibold text-cb-navy">
                                    {meal.meal_date} &middot;{" "}
                                    <span className="capitalize">
                                      {meal.meal_slot}
                                    </span>
                                  </p>
                                  <p className="text-[11px] capitalize text-cb-navy/65">
                                    {meal.meal_status}
                                    {meal.skip_reason
                                      ? ` (${meal.skip_reason})`
                                      : ""}
                                  </p>
                                </div>
                                {canSkip ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSkipTarget(meal);
                                      setSkipReason("");
                                      setActionError(null);
                                    }}
                                    className="rounded-lg border border-cb-grey bg-cb-white px-2.5 py-1 text-[11px] font-semibold text-cb-orange hover:border-cb-orange"
                                  >
                                    Skip
                                  </button>
                                ) : null}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wide text-cb-navy/75">
                          Subscription History
                        </h3>
                        <ul className="mt-2 max-h-72 space-y-2 overflow-y-auto text-xs">
                          {sub.events.map((ev) => (
                            <li
                              key={ev.id}
                              className="rounded-xl border border-cb-grey/70 bg-cb-warm-white/40 p-2.5"
                            >
                              <p className="font-semibold capitalize text-cb-navy">
                                {ev.event_type.replace("_", " ")}
                              </p>
                              <p className="text-cb-navy/75">{ev.details}</p>
                              <p className="mt-0.5 text-[10px] text-cb-navy/55">
                                {new Date(ev.created_at).toLocaleString(
                                  "en-IN",
                                  { dateStyle: "short", timeStyle: "short" }
                                )}
                              </p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Subscription Checkout Modal */}
      {selectedPlan ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sub-checkout-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-cb-navy/50 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-cb-grey pb-3">
              <div>
                <h2
                  id="sub-checkout-title"
                  className="text-lg font-bold text-cb-navy"
                >
                  Subscribe: {selectedPlan.name}
                </h2>
                <p className="text-xs text-cb-navy/65">
                  {selectedPlan.restaurant_name} &middot;{" "}
                  {selectedPlan.duration_days} days
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlan(null)}
                className="rounded-lg border border-cb-grey px-2.5 py-1 text-xs font-semibold text-cb-navy"
              >
                Close
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="sub-start-date"
                  className="block text-xs font-semibold text-cb-navy"
                >
                  Start Date
                </label>
                <input
                  id="sub-start-date"
                  type="date"
                  min={todayIso}
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-cb-grey px-3 py-2 text-sm text-cb-navy outline-none focus:border-cb-orange"
                />
              </div>

              <div>
                <label
                  htmlFor="sub-slot"
                  className="block text-xs font-semibold text-cb-navy"
                >
                  Preferred Pickup Slot
                </label>
                <select
                  id="sub-slot"
                  value={selectedSlotId}
                  onChange={(e) => setSelectedSlotId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-cb-grey px-3 py-2 text-sm text-cb-navy outline-none focus:border-cb-orange"
                >
                  {slots.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.pickup_date} &middot; {s.start_time.slice(0, 5)}&ndash;
                      {s.end_time.slice(0, 5)} (
                      {s.capacity - s.current_bookings} left)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-semibold text-cb-navy">
                  Demo Payment Method (No real charge)
                </span>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {(["upi_simulated", "cash_on_pickup"] as const).map((pm) => (
                    <button
                      key={pm}
                      type="button"
                      onClick={() => setPaymentMethod(pm)}
                      className={`rounded-xl border p-2.5 text-left text-xs font-semibold ${
                        paymentMethod === pm
                          ? "border-cb-orange bg-cb-orange/10 text-cb-navy"
                          : "border-cb-grey text-cb-navy/75"
                      }`}
                    >
                      {pm === "upi_simulated"
                        ? "UPI (Simulated)"
                        : "Cash at Pickup (Simulated)"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl bg-cb-warm-white p-3.5 text-xs">
                <div className="flex justify-between font-bold text-cb-navy">
                  <span>Total Payable ({selectedPlan.meals_included} meals)</span>
                  <span>&#8377;{Number(selectedPlan.price).toFixed(2)}</span>
                </div>
              </div>

              {bookingError ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
                  {bookingError}
                </div>
              ) : null}

              <button
                type="button"
                disabled={isBooking || !selectedSlotId}
                onClick={() => void handleConfirmSubscription()}
                className="w-full rounded-xl bg-cb-orange px-4 py-3 text-sm font-semibold text-cb-white hover:bg-cb-orange/90 disabled:opacity-60"
              >
                {isBooking
                  ? "Confirming Subscription..."
                  : "Confirm & Pay (Demo)"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Skip Meal Modal */}
      {skipTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-cb-navy/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-cb-navy">
              Skip {skipTarget.meal_slot} on {skipTarget.meal_date}?
            </h3>
            <p className="mt-1 text-xs text-cb-navy/70">
              Skipping a meal updates the restaurant&apos;s prep count. Per
              plan policy, skipping does not extend end dates or issue partial
              refunds.
            </p>
            <input
              type="text"
              value={skipReason}
              onChange={(e) => setSkipReason(e.target.value)}
              placeholder="Reason (optional)"
              className="mt-3 w-full rounded-xl border border-cb-grey px-3 py-2 text-sm outline-none focus:border-cb-orange"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSkipTarget(null)}
                className="rounded-xl border border-cb-grey px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void handleConfirmSkip()}
                className="rounded-xl bg-cb-orange px-4 py-2 text-xs font-semibold text-cb-white"
              >
                {actionBusy ? "Skipping..." : "Confirm Skip"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Pause Modal */}
      {pauseTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-cb-navy/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-cb-navy">
              Pause {pauseTarget.plan_name}?
            </h3>
            <p className="mt-1 text-xs text-cb-navy/70">
              Future scheduled meals during the pause window will be paused. Per
              policy, pausing does not alter your subscription price or end
              date ({pauseTarget.end_date}).
            </p>
            <label
              htmlFor="pause-until-input"
              className="mt-3 block text-xs font-semibold text-cb-navy"
            >
              Pause Until (optional)
            </label>
            <input
              id="pause-until-input"
              type="date"
              min={todayIso}
              max={pauseTarget.end_date}
              value={pauseUntil}
              onChange={(e) => setPauseUntil(e.target.value)}
              className="mt-1 w-full rounded-xl border border-cb-grey px-3 py-2 text-sm outline-none focus:border-cb-orange"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPauseTarget(null)}
                className="rounded-xl border border-cb-grey px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => void handleConfirmPause()}
                className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-semibold text-white"
              >
                {actionBusy ? "Pausing..." : "Confirm Pause"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
