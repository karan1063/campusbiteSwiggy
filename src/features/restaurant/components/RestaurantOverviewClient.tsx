"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STYLES,
} from "@/features/orders/labels";
import type { RestaurantOrderItem, RestaurantRow } from "@/types/database";

interface RestaurantOverviewClientProps {
  initialRestaurant: RestaurantRow | null;
  initialOrders: RestaurantOrderItem[];
  initialError: string | null;
  accessDenied: boolean;
}

export function RestaurantOverviewClient({
  initialRestaurant,
  initialOrders,
  initialError,
  accessDenied,
}: RestaurantOverviewClientProps) {
  const [restaurant] = useState<RestaurantRow | null>(initialRestaurant);
  const [orders, setOrders] = useState<RestaurantOrderItem[]>(initialOrders);
  const [error, setError] = useState<string | null>(initialError);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const refreshOrders = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch("/api/restaurant/orders", { cache: "no-store" });
      const payload = (await res.json()) as {
        orders?: RestaurantOrderItem[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(payload.error ?? "Failed to refresh orders.");
      }
      setOrders(payload.orders ?? []);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to refresh orders."
      );
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      void refreshOrders();
    }, 15000);
    return () => clearInterval(interval);
  }, [refreshOrders]);

  const stats = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    let pending = 0;
    let accepted = 0;
    let preparing = 0;
    let ready = 0;
    let completed = 0;
    let cancelled = 0;
    let todayCount = 0;
    let todayRevenue = 0;
    let preOrders = 0;

    for (const o of orders) {
      if (o.order_status === "pending") pending++;
      else if (o.order_status === "confirmed") accepted++;
      else if (o.order_status === "preparing") preparing++;
      else if (o.order_status === "ready_for_pickup") ready++;
      else if (o.order_status === "picked_up") completed++;
      else if (o.order_status === "cancelled") cancelled++;

      const createdDay = o.created_at.slice(0, 10);
      if (createdDay === todayIso) {
        todayCount++;
        if (o.order_status !== "cancelled") {
          todayRevenue += Number(o.total_amount);
        }
      }

      if (
        o.pickup_date > todayIso &&
        o.order_status !== "cancelled" &&
        o.order_status !== "picked_up"
      ) {
        preOrders++;
      }
    }

    return {
      total: orders.length,
      pending,
      accepted,
      preparing,
      ready,
      completed,
      cancelled,
      todayCount,
      todayRevenue,
      preOrders,
    };
  }, [orders]);

  return (
    <div className="space-y-6">
      {accessDenied ? (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-900"
        >
          Access restricted: Restaurant accounts cannot open Student or Admin
          dashboards.
        </div>
      ) : null}

      <section className="rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="rounded-full bg-cb-teal/15 px-3 py-1 text-xs font-semibold text-cb-teal">
              Kitchen Operations Overview
            </span>
            <h1 className="mt-3 text-2xl font-bold text-cb-navy">
              {restaurant ? restaurant.name : "Restaurant Dashboard"}
            </h1>
            <p className="mt-1 text-xs text-cb-navy/65">
              {restaurant
                ? `${restaurant.cuisine ?? "Kitchen"} · ${restaurant.address}`
                : "No restaurant is assigned to this owner account yet."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void refreshOrders()}
              disabled={isRefreshing}
              className="rounded-xl border border-cb-grey bg-cb-white px-3.5 py-2 text-xs font-semibold text-cb-navy hover:border-cb-orange disabled:opacity-60"
            >
              {isRefreshing ? "Refreshing..." : "Refresh"}
            </button>
            <Link
              href="/restaurant/orders"
              className="rounded-xl bg-cb-orange px-4 py-2 text-xs font-semibold text-cb-white hover:bg-cb-orange/90"
            >
              Manage Orders ({stats.pending} Pending) &rarr;
            </Link>
          </div>
        </div>
      </section>

      {error ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <span>Unable to load restaurant data: {error}</span>
          <button
            type="button"
            onClick={() => void refreshOrders()}
            className="rounded-lg bg-red-700 px-3 py-1 text-xs font-semibold text-white"
          >
            Retry
          </button>
        </div>
      ) : null}

      {/* KPI Grid */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-cb-grey bg-cb-white p-4">
          <p className="text-xs font-medium text-cb-navy/65">Total Orders</p>
          <p className="mt-1 text-2xl font-bold text-cb-navy">{stats.total}</p>
          <p className="mt-1 text-[11px] text-cb-navy/60">
            Today: {stats.todayCount} orders
          </p>
        </div>
        <div className="rounded-2xl border border-cb-orange/40 bg-cb-warm-white p-4">
          <p className="text-xs font-medium text-cb-orange">
            New / Pending Orders
          </p>
          <p className="mt-1 text-2xl font-bold text-cb-navy">
            {stats.pending}
          </p>
          <p className="mt-1 text-[11px] text-cb-navy/65">
            Awaiting kitchen acceptance
          </p>
        </div>
        <div className="rounded-2xl border border-cb-grey bg-cb-white p-4">
          <p className="text-xs font-medium text-cb-navy/65">
            In Kitchen (Accepted + Preparing)
          </p>
          <p className="mt-1 text-2xl font-bold text-cb-navy">
            {stats.accepted + stats.preparing}
          </p>
          <p className="mt-1 text-[11px] text-cb-navy/60">
            {stats.accepted} accepted &middot; {stats.preparing} preparing
          </p>
        </div>
        <div className="rounded-2xl border border-cb-teal/40 bg-cb-teal/10 p-4">
          <p className="text-xs font-medium text-cb-teal">
            Today&apos;s Revenue
          </p>
          <p className="mt-1 text-2xl font-bold text-cb-navy">
            &#8377;{stats.todayRevenue.toFixed(2)}
          </p>
          <p className="mt-1 text-[11px] text-cb-navy/65">
            {stats.ready} ready &middot; {stats.completed} collected
          </p>
        </div>
      </section>

      {/* Status Overview + Pre-orders */}
      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-cb-grey bg-cb-white p-5">
          <h2 className="text-base font-bold text-cb-navy">
            Order Status Breakdown
          </h2>
          <dl className="mt-3 space-y-2 text-xs">
            {[
              ["Pending", stats.pending],
              ["Accepted", stats.accepted],
              ["Preparing", stats.preparing],
              ["Ready for Pickup", stats.ready],
              ["Completed", stats.completed],
              ["Rejected / Cancelled", stats.cancelled],
            ].map(([label, count]) => (
              <div
                key={String(label)}
                className="flex items-center justify-between border-b border-cb-grey/60 py-1.5 last:border-none"
              >
                <dt className="text-cb-navy/75">{label}</dt>
                <dd className="font-bold text-cb-navy">{count}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 rounded-xl bg-cb-warm-white p-3 text-xs">
            <span className="font-semibold text-cb-navy">
              Scheduled Pre-Orders (Upcoming):
            </span>{" "}
            <span className="font-bold text-cb-orange">{stats.preOrders}</span>
          </div>
        </div>

        <div className="rounded-2xl border border-cb-grey bg-cb-white p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-cb-navy">Recent Orders</h2>
            <Link
              href="/restaurant/orders"
              className="text-xs font-semibold text-cb-orange hover:underline"
            >
              View All &rarr;
            </Link>
          </div>

          {orders.length === 0 ? (
            <div className="mt-4 rounded-xl bg-cb-warm-white/60 p-6 text-center text-xs text-cb-navy/70">
              No incoming orders yet. Orders placed by students for your
              restaurant will appear here.
            </div>
          ) : (
            <div className="mt-3 space-y-2.5">
              {orders.slice(0, 5).map((order) => (
                <div
                  key={order.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-cb-grey/80 bg-cb-warm-white/40 p-3.5"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-cb-orange">
                        {order.pickup_code}
                      </span>
                      <span className="text-xs font-semibold text-cb-navy">
                        {order.student_name}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          ORDER_STATUS_STYLES[order.order_status]
                        }`}
                      >
                        {ORDER_STATUS_LABELS[order.order_status]}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-cb-navy/65">
                      {order.restaurant_name} &middot; Slot: {order.pickup_date}{" "}
                      &middot; {order.start_time.slice(0, 5)}&ndash;
                      {order.end_time.slice(0, 5)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-cb-navy">
                      &#8377;{Number(order.total_amount).toFixed(2)}
                    </span>
                    <Link
                      href="/restaurant/orders"
                      className="rounded-lg border border-cb-grey bg-cb-white px-2.5 py-1 text-[11px] font-semibold text-cb-navy hover:border-cb-orange"
                    >
                      Manage
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
