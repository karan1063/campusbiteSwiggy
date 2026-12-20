"use client";

import Link from "next/link";
import type { PickupSlotRow } from "@/types/database";

export type MealCategoryFilter =
  | "All"
  | "Breakfast"
  | "Lunch"
  | "Snacks"
  | "Dinner";

export type BreakFulfilmentMode = "pickup" | "delivery";

interface BreakPlannerHeroProps {
  slots: PickupSlotRow[];
  selectedSlotId: string;
  onSelectSlotId: (slotId: string) => void;
  fulfilmentMode: BreakFulfilmentMode;
  onChangeFulfilmentMode: (mode: BreakFulfilmentMode) => void;
  mealCategory: MealCategoryFilter;
  onChangeMealCategory: (cat: MealCategoryFilter) => void;
  onOrderForBreak: () => void;
}

const MEAL_CATEGORIES: MealCategoryFilter[] = [
  "All",
  "Breakfast",
  "Lunch",
  "Snacks",
  "Dinner",
];

function getSlotStatusInfo(slot: PickupSlotRow | null) {
  if (!slot) {
    return {
      label: "No active slot selected",
      badgeClass: "bg-cb-bg text-cb-muted",
      remaining: 0,
    };
  }
  const remaining = Math.max(0, slot.capacity - slot.current_bookings);
  if (!slot.is_active || remaining === 0) {
    return {
      label: "Fully Booked",
      badgeClass: "bg-red-100 text-red-700",
      remaining: 0,
    };
  }
  if (remaining <= 5) {
    return {
      label: `Limited Capacity (${remaining} left)`,
      badgeClass: "bg-amber-100 text-amber-800",
      remaining,
    };
  }
  return {
    label: `Slots Available (${remaining} left)`,
    badgeClass: "bg-cb-teal/15 text-cb-teal",
    remaining,
  };
}

export function BreakPlannerHero({
  slots,
  selectedSlotId,
  onSelectSlotId,
  fulfilmentMode,
  onChangeFulfilmentMode,
  mealCategory,
  onChangeMealCategory,
  onOrderForBreak,
}: BreakPlannerHeroProps) {
  const activeSlots = slots.filter(
    (s) => s.is_active && s.capacity - s.current_bookings > 0
  );
  const selectedSlot =
    slots.find((s) => s.id === selectedSlotId) ?? activeSlots[0] ?? null;
  const statusInfo = getSlotStatusInfo(selectedSlot);

  return (
    <section
      aria-labelledby="break-planner-heading"
      className="rounded-2xl border border-cb-orange/30 bg-cb-warm-white p-5 shadow-xs sm:p-7"
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
        {/* Left: Break Identity & Controls */}
        <div className="flex-1 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-cb-orange px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-cb-white">
              Break-Time Planner
            </span>
            <span className="text-xs font-semibold text-cb-navy">
              Your Campus. Your Food. Your Break.
            </span>
          </div>

          <div>
            <h1
              id="break-planner-heading"
              className="text-2xl font-extrabold tracking-tight text-cb-navy sm:text-3xl"
            >
              Your next meal break
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-cb-muted sm:text-sm">
              Pick your upcoming break window and fulfilment preference. We show
              only kitchens and dishes ready for that exact slot.
            </p>
          </div>

          {/* Meal Category Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-bold uppercase text-cb-muted">
              Meal:
            </span>
            {MEAL_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => onChangeMealCategory(cat)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                  mealCategory === cat
                    ? "border-cb-navy bg-cb-navy text-cb-white"
                    : "border-cb-grey bg-cb-white text-cb-navy hover:border-cb-orange"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Slot & Fulfilment Selectors */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="break-slot-select"
                className="block text-[11px] font-bold uppercase tracking-wide text-cb-muted"
              >
                Select Meal Window
              </label>
              <select
                id="break-slot-select"
                value={selectedSlot?.id ?? ""}
                onChange={(e) => onSelectSlotId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-cb-grey bg-cb-white px-3 py-2.5 text-xs font-semibold text-cb-navy outline-none focus:border-cb-orange"
              >
                {slots.length === 0 ? (
                  <option value="">No scheduled slots configured</option>
                ) : (
                  slots.map((slot) => {
                    const rem = Math.max(0, slot.capacity - slot.current_bookings);
                    return (
                      <option key={slot.id} value={slot.id}>
                        {slot.pickup_date} · {slot.start_time.slice(0, 5)}–
                        {slot.end_time.slice(0, 5)} ({rem} spots)
                      </option>
                    );
                  })
                )}
              </select>
            </div>

            <div>
              <span className="block text-[11px] font-bold uppercase tracking-wide text-cb-muted">
                Fulfilment Method
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onChangeFulfilmentMode("pickup")}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors ${
                    fulfilmentMode === "pickup"
                      ? "border-cb-orange bg-cb-orange text-cb-white"
                      : "border-cb-grey bg-cb-white text-cb-navy hover:border-cb-orange"
                  }`}
                >
                  Campus Pickup
                </button>
                <button
                  type="button"
                  onClick={() => onChangeFulfilmentMode("delivery")}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors ${
                    fulfilmentMode === "delivery"
                      ? "border-cb-orange bg-cb-orange text-cb-white"
                      : "border-cb-grey bg-cb-white text-cb-navy hover:border-cb-orange"
                  }`}
                >
                  Campus Delivery
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Active Window Summary Card + Actions */}
        <div className="flex w-full flex-col justify-between rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs lg:w-80 shrink-0">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-cb-muted">
                Next Break Window
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${statusInfo.badgeClass}`}
              >
                {statusInfo.label}
              </span>
            </div>

            {selectedSlot ? (
              <div className="mt-3">
                <p className="text-xl font-extrabold text-cb-navy">
                  {selectedSlot.start_time.slice(0, 5)} &ndash;{" "}
                  {selectedSlot.end_time.slice(0, 5)}
                </p>
                <p className="mt-0.5 text-xs text-cb-muted">
                  Date: {selectedSlot.pickup_date} &middot; Mode:{" "}
                  <span className="font-semibold text-cb-navy">
                    {fulfilmentMode === "pickup"
                      ? "Campus Pickup Hub"
                      : "Campus Delivery (OTP)"}
                  </span>
                </p>
              </div>
            ) : (
              <p className="mt-3 text-xs text-cb-muted">
                No upcoming active pickup windows found right now.
              </p>
            )}
          </div>

          <div className="mt-5 space-y-2.5">
            <button
              type="button"
              onClick={onOrderForBreak}
              className="w-full rounded-xl bg-cb-orange px-4 py-3 text-xs font-bold text-cb-white shadow-xs transition-colors hover:bg-cb-orange-hover"
            >
              Order for My Break &rarr;
            </button>

            <div className="grid grid-cols-2 gap-1.5 text-[11px] font-semibold">
              <Link
                href="/student/food?category=Thali"
                className="rounded-lg border border-cb-grey bg-cb-bg px-2.5 py-1.5 text-center text-cb-navy hover:border-cb-orange hover:text-cb-orange"
              >
                Quick Lunch
              </Link>
              <Link
                href="/student/subscriptions"
                className="rounded-lg border border-cb-grey bg-cb-bg px-2.5 py-1.5 text-center text-cb-navy hover:border-cb-orange hover:text-cb-orange"
              >
                Monthly Dabba
              </Link>
              <Link
                href="/student/subscriptions"
                className="rounded-lg border border-cb-grey bg-cb-bg px-2.5 py-1.5 text-center text-cb-navy hover:border-cb-orange hover:text-cb-orange"
              >
                Lunch &amp; Dinner
              </Link>
              <Link
                href="/student/slots"
                className="rounded-lg border border-cb-grey bg-cb-bg px-2.5 py-1.5 text-center text-cb-navy hover:border-cb-orange hover:text-cb-orange"
              >
                Schedule Meal
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
