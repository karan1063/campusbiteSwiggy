"use client";

import Link from "next/link";
import type { PickupSlotRow } from "@/types/database";

export type MealBreakKey =
  | "breakfast"
  | "lunch"
  | "snacks"
  | "evening_snacks"
  | "dinner";

export type BreakFulfilmentMode = "pickup" | "delivery";

interface BreakPlannerHeroProps {
  slots: PickupSlotRow[];
  selectedSlotId: string;
  onSelectSlotId: (slotId: string) => void;
  fulfilmentMode: BreakFulfilmentMode;
  onChangeFulfilmentMode: (mode: BreakFulfilmentMode) => void;
  mealBreak: MealBreakKey;
  onChangeMealBreak: (meal: MealBreakKey) => void;
  onOrderForBreak: () => void;
}

const MEAL_BREAK_OPTIONS: { key: MealBreakKey; label: string }[] = [
  { key: "breakfast", label: "Breakfast" },
  { key: "lunch", label: "Lunch" },
  { key: "snacks", label: "Snacks" },
  { key: "evening_snacks", label: "Evening Snacks" },
  { key: "dinner", label: "Dinner" },
];

function getSlotStatusInfo(slot: PickupSlotRow | null) {
  if (!slot) {
    return {
      label: "No active slot selected",
      badgeClass: "bg-cb-bg text-cb-muted",
    };
  }
  const remaining = Math.max(0, slot.capacity - slot.current_bookings);
  if (!slot.is_active || remaining === 0) {
    return {
      label: "Fully Booked",
      badgeClass: "bg-red-100 text-red-700",
    };
  }
  if (remaining <= 5) {
    return {
      label: `Limited Capacity (${remaining} left)`,
      badgeClass: "bg-amber-100 text-amber-800",
    };
  }
  return {
    label: `Slots Available (${remaining} left)`,
    badgeClass: "bg-cb-teal/15 text-cb-teal",
  };
}

export function BreakPlannerHero({
  slots,
  selectedSlotId,
  onSelectSlotId,
  fulfilmentMode,
  onChangeFulfilmentMode,
  mealBreak,
  onChangeMealBreak,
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
      className="rounded-2xl border border-cb-orange/30 bg-cb-warm-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        {/* Left: Meal Break Selector */}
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
              Select your break to instantly filter food categories and
              restaurants serving fresh options right now.
            </p>
          </div>

          {/* 5 Dynamic Meal Break Options */}
          <div className="flex flex-wrap items-center gap-2">
            {MEAL_BREAK_OPTIONS.map((opt) => {
              const active = mealBreak === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onChangeMealBreak(opt.key)}
                  className={`rounded-full border px-4 py-1.5 text-xs font-bold transition-colors ${
                    active
                      ? "border-cb-orange bg-cb-orange text-cb-white shadow-xs"
                      : "border-cb-grey bg-cb-white text-cb-navy hover:border-cb-orange hover:text-cb-orange"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Slot & Fulfilment Selectors */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="break-slot-select"
                className="block text-[11px] font-bold uppercase tracking-wide text-cb-muted"
              >
                Pickup / Delivery Window
              </label>
              <select
                id="break-slot-select"
                value={selectedSlot?.id ?? ""}
                onChange={(e) => onSelectSlotId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-cb-grey bg-cb-white px-3 py-2 text-xs font-semibold text-cb-navy outline-none focus:border-cb-orange"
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
              <div className="mt-1 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onChangeFulfilmentMode("pickup")}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                    fulfilmentMode === "pickup"
                      ? "border-cb-navy bg-cb-navy text-cb-white"
                      : "border-cb-grey bg-cb-white text-cb-navy hover:border-cb-orange"
                  }`}
                >
                  Campus Pickup
                </button>
                <button
                  type="button"
                  onClick={() => onChangeFulfilmentMode("delivery")}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                    fulfilmentMode === "delivery"
                      ? "border-cb-navy bg-cb-navy text-cb-white"
                      : "border-cb-grey bg-cb-white text-cb-navy hover:border-cb-orange"
                  }`}
                >
                  Campus Delivery
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Active Window Summary Card + Quick Shortcuts */}
        <div className="flex w-full shrink-0 flex-col justify-between rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs lg:w-72">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wide text-cb-muted">
                Selected Window
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${statusInfo.badgeClass}`}
              >
                {statusInfo.label}
              </span>
            </div>

            {selectedSlot ? (
              <div className="mt-2">
                <p className="text-lg font-extrabold text-cb-navy">
                  {selectedSlot.start_time.slice(0, 5)} &ndash;{" "}
                  {selectedSlot.end_time.slice(0, 5)}
                </p>
                <p className="text-[11px] text-cb-muted">
                  {selectedSlot.pickup_date} &middot;{" "}
                  {fulfilmentMode === "pickup"
                    ? "Campus Pickup Hub"
                    : "Campus Delivery (OTP)"}
                </p>
              </div>
            ) : (
              <p className="mt-2 text-xs text-cb-muted">
                No upcoming active pickup windows found.
              </p>
            )}
          </div>

          <div className="mt-4 space-y-2">
            <button
              type="button"
              onClick={onOrderForBreak}
              className="w-full rounded-xl bg-cb-orange px-4 py-2.5 text-xs font-bold text-cb-white shadow-xs transition-colors hover:bg-cb-orange-hover"
            >
              Order for My Break &rarr;
            </button>

            <div className="grid grid-cols-2 gap-1.5 text-[11px] font-semibold">
              <Link
                href="/student/subscriptions"
                className="rounded-lg border border-cb-grey bg-cb-bg px-2 py-1.5 text-center text-cb-navy hover:border-cb-orange hover:text-cb-orange"
              >
                Monthly Dabba
              </Link>
              <Link
                href="/student/slots"
                className="rounded-lg border border-cb-grey bg-cb-bg px-2 py-1.5 text-center text-cb-navy hover:border-cb-orange hover:text-cb-orange"
              >
                All Slots
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
