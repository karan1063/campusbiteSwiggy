"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STYLES,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/features/orders/labels";
import type { OrderStatus, StudentOrderSummary } from "@/types/database";

type OrderFilter = "all" | "active" | "completed" | "cancelled";

const ACTIVE_STATUSES: readonly OrderStatus[] = [
  "pending",
  "confirmed",
  "preparing",
  "ready_for_pickup",
];

interface OrdersHistoryClientProps {
  initialOrders: StudentOrderSummary[];
  initialError: string | null;
}

export function OrdersHistoryClient({
  initialOrders,
  initialError,
}: OrdersHistoryClientProps) {
  const [orders, setOrders] = useState<StudentOrderSummary[]>(initialOrders);
  const [filter, setFilter] = useState<OrderFilter>("all");
  const [searchId, setSearchId] = useState("");
  const isLoading = false;
  const [error, setError] = useState<string | null>(initialError);

  const loadOrders = useCallback(async () => {
    try {
      const res = await fetch("/api/orders", { cache: "no-store" });
      const payload = (await res.json()) as {
        orders?: StudentOrderSummary[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(payload.error ?? "Failed to load orders.");
      }
      setOrders(payload.orders ?? []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load orders.");
    }
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      void loadOrders();
    }, 15000);

    return () => {
      clearInterval(interval);
    };
  }, [loadOrders]);

  const filteredOrders = useMemo(() => {
    const q = searchId.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesFilter =
        filter === "all"
          ? true
          : filter === "active"
          ? ACTIVE_STATUSES.includes(order.order_status)
          : filter === "completed"
          ? order.order_status === "picked_up"
          : order.order_status === "cancelled";

      const matchesSearch =
        !q ||
        order.id.toLowerCase().includes(q) ||
        order.pickup_code.toLowerCase().includes(q);

      return matchesFilter && matchesSearch;
    });
  }, [orders, filter, searchId]);

  const filterTabs: Array<{ key: OrderFilter; label: string }> = [
    { key: "all", label: "All Orders" },
    { key: "active", label: "Active Orders" },
    { key: "completed", label: "Completed Orders" },
    { key: "cancelled", label: "Cancelled Orders" },
  ];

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
            My Orders &amp; Tracking
          </h1>
          <p className="text-xs text-cb-navy/65">
            Track live order progress, pickup slots, and CampusBite hub codes
          </p>
        </div>
        <Link
          href="/student/restaurants"
          className="rounded-xl bg-cb-orange px-4 py-2 text-xs font-semibold text-cb-white hover:bg-cb-orange/90"
        >
          Order More Meals
        </Link>
      </div>

      <div className="space-y-3 rounded-2xl border border-cb-grey bg-cb-white p-4">
        <input
          type="search"
          value={searchId}
          onChange={(e) => setSearchId(e.target.value)}
          placeholder="Search by Order ID or Pickup Code (e.g. CB-...)"
          aria-label="Search orders by Order ID"
          className="w-full rounded-xl border border-cb-grey bg-cb-warm-white/60 px-3.5 py-2.5 text-sm text-cb-navy outline-none transition-colors placeholder:text-cb-navy/45 focus:border-cb-orange focus:bg-cb-white"
        />

        <div className="flex flex-wrap gap-2">
          {filterTabs.map((tab) => {
            const active = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setFilter(tab.key)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-cb-navy text-cb-white"
                    : "border border-cb-grey bg-cb-warm-white/60 text-cb-navy/80 hover:border-cb-orange"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div
              key={idx}
              className="h-36 animate-pulse rounded-2xl border border-cb-grey bg-cb-white"
            />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="rounded-2xl border border-cb-grey bg-cb-white p-10 text-center">
          <p className="text-base font-bold text-cb-navy">
            No matching orders found
          </p>
          <p className="mt-1 text-sm text-cb-navy/70">
            {orders.length === 0
              ? "Place your first advance order to track it here."
              : "Try switching filters or clearing your Order ID search."}
          </p>
          {orders.length === 0 ? (
            <Link
              href="/student/restaurants"
              className="mt-4 inline-block rounded-xl bg-cb-orange px-5 py-2.5 text-sm font-semibold text-cb-white"
            >
              Browse Restaurants
            </Link>
          ) : null}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => (
            <div
              key={order.id}
              className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-cb-grey/70 pb-3.5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-cb-navy">
                      {order.restaurant_name}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        ORDER_STATUS_STYLES[order.order_status]
                      }`}
                    >
                      {ORDER_STATUS_LABELS[order.order_status]}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[11px] text-cb-navy/60">
                    Order ID: {order.id}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-base font-bold text-cb-navy">
                    &#8377;{Number(order.total_amount).toFixed(2)}
                  </p>
                  <p className="text-[11px] text-cb-navy/60">
                    {new Date(order.created_at).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </p>
                </div>
              </div>

              {order.items && order.items.length > 0 ? (
                <p className="mt-3 text-xs text-cb-navy/80">
                  <span className="font-semibold text-cb-navy">Items:</span>{" "}
                  {order.items
                    .map((item) => `${item.quantity}x ${item.item_name}`)
                    .join(", ")}
                </p>
              ) : null}

              <div className="mt-3 grid gap-2 text-xs text-cb-navy/75 sm:grid-cols-3">
                <p>
                  <span className="font-semibold text-cb-navy">Pickup:</span>{" "}
                  {order.pickup_date} &middot; {order.start_time.slice(0, 5)}
                  &ndash;{order.end_time.slice(0, 5)}
                </p>
                <p>
                  <span className="font-semibold text-cb-navy">Hub:</span>{" "}
                  CampusBite Pickup Hub
                </p>
                <p>
                  <span className="font-semibold text-cb-navy">Payment:</span>{" "}
                  {PAYMENT_METHOD_LABELS[order.payment_method] ??
                    order.payment_method}{" "}
                  (
                  {PAYMENT_STATUS_LABELS[order.payment_status] ??
                    order.payment_status}
                  )
                </p>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-cb-grey/70 pt-3">
                <span className="text-xs font-semibold text-cb-navy/75">
                  Pickup Code:{" "}
                  <span className="font-mono font-bold text-cb-orange">
                    {order.pickup_code}
                  </span>
                </span>
                <Link
                  href={`/student/orders/${order.id}`}
                  className="rounded-xl bg-cb-navy px-4 py-2 text-xs font-semibold text-cb-white transition-colors hover:bg-cb-navy/90"
                >
                  Track Order &rarr;
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
