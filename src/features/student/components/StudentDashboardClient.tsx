"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STYLES,
} from "@/features/orders/labels";
import { type RecommendedMeal } from "@/features/student/api";
import { PickupSlotsPreview } from "@/features/student/components/PickupSlotsPreview";
import { RecommendationSection } from "@/features/student/components/RecommendationSection";
import { RestaurantCard } from "@/features/student/components/RestaurantCard";
import type {
  NotificationRow,
  OrderStatus,
  PickupSlotRow,
  RestaurantRow,
  StudentOrderSummary,
} from "@/types/database";

const ACTIVE_ORDER_STATUSES: readonly OrderStatus[] = [
  "pending",
  "confirmed",
  "preparing",
  "ready_for_pickup",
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

const QUICK_LINKS = [
  {
    title: "Browse Restaurants",
    href: "/student/restaurants",
    badge: "Live",
    description: "Explore demo campus kitchens and menus.",
    active: true,
  },
  {
    title: "My Orders",
    href: "/student/orders",
    badge: "Live",
    description: "Track scheduled batches and pickup codes.",
    active: true,
  },
  {
    title: "Monthly Dabba",
    href: "/student/subscriptions",
    badge: "Live",
    description: "Weekly & monthly campus meal plans.",
    active: true,
  },
  {
    title: "Group Orders",
    href: "/student/groups",
    badge: "Live",
    description: "Consolidate hostel or club meal orders.",
    active: true,
  },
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

export function StudentDashboardClient({
  fullName,
  accessDenied,
  initialRestaurants,
  initialSlots,
  initialOrders,
  initialNotifications,
  initialError,
}: StudentDashboardClientProps) {
  const [restaurants] = useState<RestaurantRow[]>(initialRestaurants);
  const [slots] = useState<PickupSlotRow[]>(initialSlots);
  const [orders] = useState<StudentOrderSummary[]>(initialOrders);
  const [notifications] = useState<NotificationRow[]>(initialNotifications);
  const isLoading = false;
  const error = initialError;

  return (
    <div className="space-y-8">
      {accessDenied ? (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900"
        >
          Access restricted: Student accounts cannot open Restaurant or Admin
          dashboards.
        </div>
      ) : null}

      <section className="rounded-2xl border border-cb-grey bg-cb-warm-white p-6 shadow-xs sm:p-8">
        <span className="inline-block rounded-full bg-cb-orange/15 px-3 py-1 text-xs font-semibold text-cb-orange">
          Student Workspace
        </span>
        <h1 className="mt-4 text-2xl font-bold tracking-tight text-cb-navy sm:text-3xl">
          Welcome back, {fullName}
        </h1>
        <p className="mt-1.5 text-base font-semibold text-cb-orange">
          Your Food, Ready Before Your Break.
        </p>
        <p className="mt-2 max-w-2xl text-sm text-cb-muted">
          Order meals in advance from nearby kitchens. Demand is consolidated
          into scheduled batches and delivered straight to the campus pickup hub
          before your lunch break.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link
            href="/student/restaurants"
            className="rounded-xl bg-cb-orange px-4 py-2.5 text-sm font-semibold text-cb-white shadow-xs transition-colors hover:bg-cb-orange-hover"
          >
            Explore All Restaurants ({restaurants.length}) &rarr;
          </Link>
          <Link
            href="/student/food"
            className="rounded-xl border border-cb-grey bg-cb-white px-4 py-2.5 text-sm font-semibold text-cb-navy transition-colors hover:border-cb-orange hover:text-cb-orange"
          >
            Search All Dishes &rarr;
          </Link>
          <Link
            href="/student/orders"
            className="rounded-xl border border-cb-grey bg-cb-white px-4 py-2.5 text-sm font-semibold text-cb-navy transition-colors hover:border-cb-orange hover:text-cb-orange"
          >
            My Orders ({orders.filter((o) => ACTIVE_ORDER_STATUSES.includes(o.order_status)).length} Active)
          </Link>
        </div>
      </section>

      {/* Cuisine Discovery & Popular Food Categories */}
      <section className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-cb-grey bg-cb-white p-5">
          <h2 className="text-base font-bold text-cb-navy">
            Cuisine Discovery
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {Array.from(
              new Set(restaurants.map((r) => r.cuisine ?? "Indian"))
            )
              .sort()
              .map((cuisine) => (
                <Link
                  key={cuisine}
                  href={`/student/restaurants?cuisine=${encodeURIComponent(cuisine)}`}
                  className="rounded-full border border-cb-grey bg-cb-warm-white/70 px-3.5 py-1.5 text-xs font-semibold text-cb-navy transition-colors hover:border-cb-orange hover:text-cb-orange"
                >
                  {cuisine}
                </Link>
              ))}
          </div>
        </div>

        <div className="rounded-2xl border border-cb-grey bg-cb-white p-5">
          <h2 className="text-base font-bold text-cb-navy">
            Popular Food Categories
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {POPULAR_CATEGORIES.map((category) => (
              <Link
                key={category}
                href={`/student/food?category=${encodeURIComponent(category)}`}
                className="rounded-full border border-cb-grey bg-cb-warm-white/70 px-3.5 py-1.5 text-xs font-semibold text-cb-navy transition-colors hover:border-cb-teal hover:text-cb-teal"
              >
                {category}
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Active Order Summary & Recent Notifications */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-cb-grey bg-cb-white p-5 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-cb-navy">
              Latest Order &amp; Pickup Reminder
            </h2>
            <span className="rounded-full bg-cb-orange/15 px-2.5 py-0.5 text-xs font-semibold text-cb-orange">
              {
                orders.filter((o) =>
                  ACTIVE_ORDER_STATUSES.includes(o.order_status)
                ).length
              }{" "}
              Active Orders
            </span>
          </div>

          {isLoading ? (
            <div className="mt-3 h-24 animate-pulse rounded-xl bg-cb-warm-white" />
          ) : orders.length === 0 ? (
            <div className="mt-3 rounded-xl bg-cb-warm-white/60 p-4 text-xs text-cb-navy/70">
              You have no orders yet. Browse restaurants to schedule your first
              campus pickup.
            </div>
          ) : (
            (() => {
              const latest = orders[0];
              return (
                <div className="mt-3 flex flex-col justify-between gap-4 rounded-xl border border-cb-grey/80 bg-cb-warm-white/50 p-4 sm:flex-row sm:items-center">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-cb-navy">
                        {latest.restaurant_name}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          ORDER_STATUS_STYLES[latest.order_status]
                        }`}
                      >
                        {ORDER_STATUS_LABELS[latest.order_status]}
                      </span>
                    </div>
                    <p className="text-xs text-cb-navy/75">
                      Pickup Reminder:{" "}
                      <span className="font-semibold text-cb-navy">
                        {latest.pickup_date} &middot;{" "}
                        {latest.start_time.slice(0, 5)}&ndash;
                        {latest.end_time.slice(0, 5)}
                      </span>{" "}
                      at CampusBite Hub (Code:{" "}
                      <span className="font-mono font-bold text-cb-orange">
                        {latest.pickup_code}
                      </span>
                      )
                    </p>
                  </div>
                  <Link
                    href={`/student/orders/${latest.id}`}
                    className="shrink-0 rounded-xl bg-cb-navy px-4 py-2 text-xs font-semibold text-cb-white hover:bg-cb-navy/90"
                  >
                    View Order &rarr;
                  </Link>
                </div>
              );
            })()
          )}
        </div>

        <div className="rounded-2xl border border-cb-grey bg-cb-white p-5">
          <h2 className="text-base font-bold text-cb-navy">
            Recent Notifications
          </h2>
          {isLoading ? (
            <div className="mt-3 h-24 animate-pulse rounded-xl bg-cb-warm-white" />
          ) : notifications.length === 0 ? (
            <p className="mt-3 text-xs text-cb-navy/65">
              No notifications yet. Order updates will appear here.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {notifications.slice(0, 3).map((n) => (
                <li
                  key={n.id}
                  className={`rounded-xl border border-cb-grey/70 p-2.5 text-xs ${
                    n.is_read ? "bg-cb-white" : "bg-cb-warm-white"
                  }`}
                >
                  <p className="text-cb-navy">{n.message}</p>
                  <p className="mt-1 text-[10px] text-cb-navy/55">
                    {new Date(n.created_at).toLocaleString("en-IN", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section aria-labelledby="quick-nav-heading" className="space-y-3">
        <h2
          id="quick-nav-heading"
          className="text-lg font-bold text-cb-navy"
        >
          Quick Navigation
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {QUICK_LINKS.map((item) =>
            item.active && item.href ? (
              <Link
                key={item.title}
                href={item.href}
                className="flex flex-col justify-between rounded-2xl border border-cb-grey bg-cb-white p-4 transition-colors hover:border-cb-orange"
              >
                <div>
                  <span className="inline-block rounded-md bg-cb-teal/15 px-2 py-0.5 text-[11px] font-semibold text-cb-teal">
                    {item.badge}
                  </span>
                  <h3 className="mt-2.5 text-sm font-bold text-cb-navy">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-cb-navy/70">
                    {item.description}
                  </p>
                </div>
                <span className="mt-3 text-xs font-semibold text-cb-orange">
                  Open &rarr;
                </span>
              </Link>
            ) : (
              <div
                key={item.title}
                className="flex flex-col justify-between rounded-2xl border border-cb-grey bg-cb-white/70 p-4 opacity-80"
              >
                <div>
                  <span className="inline-block rounded-md bg-cb-grey px-2 py-0.5 text-[11px] font-semibold text-cb-navy/75">
                    {item.badge}
                  </span>
                  <h3 className="mt-2.5 text-sm font-bold text-cb-navy">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-cb-navy/65">
                    {item.description}
                  </p>
                </div>
              </div>
            )
          )}
        </div>
      </section>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Unable to load dashboard data from Supabase: {error}
        </div>
      ) : null}

      <section aria-labelledby="popular-restaurants-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2
            id="popular-restaurants-heading"
            className="text-lg font-bold text-cb-navy"
          >
            Popular Restaurants
          </h2>
          <Link
            href="/student/restaurants"
            className="text-xs font-semibold text-cb-orange hover:underline"
          >
            View all &rarr;
          </Link>
        </div>
        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-64 animate-pulse rounded-2xl border border-cb-grey bg-cb-white"
              />
            ))}
          </div>
        ) : restaurants.length === 0 ? (
          <div className="rounded-2xl border border-cb-grey bg-cb-white p-6 text-sm text-cb-navy/70">
            No demo restaurants found in the database.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {restaurants.slice(0, 4).map((restaurant) => (
              <RestaurantCard key={restaurant.id} restaurant={restaurant} />
            ))}
          </div>
        )}
      </section>

      {restaurants.length > 4 ? (
        <section aria-labelledby="new-restaurants-heading" className="space-y-3">
          <div className="flex items-center justify-between">
            <h2
              id="new-restaurants-heading"
              className="text-lg font-bold text-cb-navy"
            >
              New Demo Restaurants
            </h2>
            <Link
              href="/student/restaurants"
              className="text-xs font-semibold text-cb-orange hover:underline"
            >
              Explore all {restaurants.length} &rarr;
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {restaurants.slice(4, 8).map((restaurant) => (
              <RestaurantCard key={restaurant.id} restaurant={restaurant} />
            ))}
          </div>
        </section>
      ) : null}

      <RecommendationSection />

      <section aria-labelledby="pickup-slots-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2
            id="pickup-slots-heading"
            className="text-lg font-bold text-cb-navy"
          >
            Available Pickup Slots (Preview)
          </h2>
          <span className="text-xs text-cb-navy/65">
            Slot booking opens in Phase 5
          </span>
        </div>
        <PickupSlotsPreview slots={slots} isLoading={isLoading} error={error} />
      </section>
    </div>
  );
}
