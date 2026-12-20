"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type {
  BreakFulfilmentMode,
  MealCategoryFilter,
} from "@/features/student/components/BreakPlannerHero";
import type { PickupSlotRow, RestaurantRow } from "@/types/database";

type RadarTab =
  | "break"
  | "pickup"
  | "delivery"
  | "all"
  | "offers";

interface CampusMealRadarProps {
  restaurants: RestaurantRow[];
  selectedSlot: PickupSlotRow | null;
  fulfilmentMode: BreakFulfilmentMode;
  mealCategory: MealCategoryFilter;
  offerBadgeByRestaurant: Map<string, string>;
}

function getCapacityStatus(slot: PickupSlotRow | null, isActive: boolean) {
  if (!isActive) {
    return {
      text: "Not Available for Selected Time",
      cls: "bg-cb-bg text-cb-muted",
      eligible: false,
    };
  }
  if (!slot) {
    return {
      text: "Select a Slot",
      cls: "bg-cb-bg text-cb-muted",
      eligible: true,
    };
  }
  const rem = Math.max(0, slot.capacity - slot.current_bookings);
  if (!slot.is_active || rem === 0) {
    return {
      text: "Fully Booked",
      cls: "bg-red-100 text-red-700",
      eligible: false,
    };
  }
  if (rem <= 5) {
    return {
      text: `Limited Capacity (${rem} left)`,
      cls: "bg-amber-100 text-amber-800",
      eligible: true,
    };
  }
  return {
    text: `Slots Available (${rem} left)`,
    cls: "bg-cb-teal/15 text-cb-teal",
    eligible: true,
  };
}

export function CampusMealRadar({
  restaurants,
  selectedSlot,
  fulfilmentMode,
  mealCategory,
  offerBadgeByRestaurant,
}: CampusMealRadarProps) {
  const [activeTab, setActiveTab] = useState<RadarTab>("break");
  const [visibleCount, setVisibleCount] = useState(6);

  const activeRestaurants = useMemo(
    () => restaurants.filter((r) => r.is_active),
    [restaurants]
  );

  const slotEligible = Boolean(
    selectedSlot &&
      selectedSlot.is_active &&
      selectedSlot.capacity - selectedSlot.current_bookings > 0
  );

  const offersCount = useMemo(
    () =>
      activeRestaurants.filter((r) => offerBadgeByRestaurant.has(r.id)).length,
    [activeRestaurants, offerBadgeByRestaurant]
  );

  const tabs: { key: RadarTab; label: string; count: number }[] = [
    {
      key: "break",
      label: "Available for My Break",
      count: slotEligible ? activeRestaurants.length : 0,
    },
    {
      key: "pickup",
      label: "Pickup Available",
      count: activeRestaurants.length,
    },
    {
      key: "delivery",
      label: "Campus Delivery",
      count: activeRestaurants.length,
    },
    {
      key: "all",
      label: "All Restaurants",
      count: restaurants.length,
    },
    {
      key: "offers",
      label: "Offers Available",
      count: offersCount,
    },
  ].filter((t) => t.count > 0 || t.key === "all") as {
    key: RadarTab;
    label: string;
    count: number;
  }[];

  const filteredRestaurants = useMemo(() => {
    if (activeTab === "all") return restaurants;
    if (activeTab === "offers") {
      return activeRestaurants.filter((r) => offerBadgeByRestaurant.has(r.id));
    }
    if (activeTab === "break" && !slotEligible) {
      return [];
    }
    return activeRestaurants;
  }, [
    activeTab,
    restaurants,
    activeRestaurants,
    offerBadgeByRestaurant,
    slotEligible,
  ]);

  const visibleList = filteredRestaurants.slice(0, visibleCount);

  return (
    <section
      id="campus-meal-radar"
      aria-labelledby="campus-meal-radar-heading"
      className="space-y-4"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2
            id="campus-meal-radar-heading"
            className="text-xl font-bold text-cb-navy"
          >
            What&apos;s available around campus?
          </h2>
          <p className="text-xs text-cb-muted">
            Campus Meal Radar &middot;{" "}
            {selectedSlot
              ? `Window ${selectedSlot.start_time.slice(0, 5)}–${selectedSlot.end_time.slice(0, 5)}`
              : "All active kitchens"}{" "}
            &middot;{" "}
            {fulfilmentMode === "pickup" ? "Campus Pickup" : "Campus Delivery"}
            {mealCategory !== "All" ? ` · ${mealCategory}` : ""}
          </p>
        </div>
        <Link
          href="/student/restaurants"
          className="text-xs font-semibold text-cb-orange hover:underline"
        >
          Browse all {restaurants.length} kitchens &rarr;
        </Link>
      </div>

      {/* Smart Availability Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setActiveTab(tab.key);
              setVisibleCount(6);
            }}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === tab.key
                ? "border-cb-orange bg-cb-orange text-cb-white"
                : "border-cb-grey bg-cb-white text-cb-navy hover:border-cb-orange"
            }`}
          >
            {tab.label} ({tab.count})
          </button>
        ))}
      </div>

      {visibleList.length === 0 ? (
        <div className="rounded-2xl border border-cb-grey bg-cb-white p-6 text-xs text-cb-muted">
          No kitchens available for the selected break window. Try choosing an
          available pickup slot above or switching to &ldquo;All Restaurants&rdquo;.
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {visibleList.map((rest) => {
              const cap = getCapacityStatus(selectedSlot, rest.is_active);
              const offerBadge = offerBadgeByRestaurant.get(rest.id) ?? null;

              return (
                <Link
                  key={rest.id}
                  href={`/student/restaurants/${rest.id}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-cb-grey bg-cb-white shadow-xs transition-all hover:border-cb-orange hover:shadow-md sm:flex-row"
                >
                  <div className="relative h-40 w-full shrink-0 overflow-hidden bg-cb-warm-white sm:h-auto sm:w-44">
                    {rest.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={rest.image_url}
                        alt={rest.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-cb-warm-white text-lg font-bold text-cb-orange">
                        {rest.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    {offerBadge ? (
                      <span className="absolute top-2.5 left-2.5 rounded-md bg-cb-orange px-2 py-0.5 text-[10px] font-bold text-cb-white shadow-xs">
                        {offerBadge}
                      </span>
                    ) : null}
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="rounded-md bg-cb-bg px-2 py-0.5 text-[10px] font-bold text-cb-navy">
                          {rest.cuisine ?? "Campus Kitchen"}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${cap.cls}`}
                        >
                          {cap.text}
                        </span>
                      </div>

                      <h3 className="mt-2 text-base font-bold text-cb-navy group-hover:text-cb-orange">
                        {rest.name}
                      </h3>
                      <p className="mt-1 line-clamp-2 text-xs text-cb-muted">
                        {rest.description}
                      </p>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-cb-grey/70 pt-2.5 text-[11px]">
                      <span className="font-medium text-cb-teal">
                        Pickup &amp; Delivery Ready
                      </span>
                      <span className="font-bold text-cb-orange">
                        View Menu &rarr;
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>

          {visibleCount < filteredRestaurants.length ? (
            <div className="flex justify-center pt-1">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + 6)}
                className="rounded-xl border border-cb-grey bg-cb-white px-5 py-2.5 text-xs font-bold text-cb-navy shadow-xs transition-colors hover:border-cb-orange hover:text-cb-orange"
              >
                Load More Kitchens (
                {filteredRestaurants.length - visibleCount} remaining)
              </button>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
