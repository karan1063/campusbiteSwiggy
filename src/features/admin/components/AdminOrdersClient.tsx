"use client";

import { useState } from "react";

export interface UnifiedOrderItem {
  id: string;
  order_kind: "individual" | "group";
  customer_label: string;
  restaurant_id: string;
  restaurant_name: string;
  total_amount: number;
  payment_status: string;
  payment_method: string;
  status: string;
  pickup_code: string;
  pickup_date: string;
  start_time: string;
  end_time: string;
  created_at: string;
  items: {
    item_name: string;
    quantity: number;
    unit_price: number;
    subtotal: number;
  }[];
}

interface AdminOrdersClientProps {
  initialTotal: number;
  initialItems: UnifiedOrderItem[];
  restaurants: { id: string; name: string }[];
  initialError: string | null;
}

const PAGE_SIZE = 15;

export function AdminOrdersClient({
  initialTotal,
  initialItems,
  restaurants,
  initialError,
}: AdminOrdersClientProps) {
  const [items, setItems] = useState<UnifiedOrderItem[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [kind, setKind] = useState("all");
  const [restaurantId, setRestaurantId] = useState("");
  const [status, setStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  async function loadPage(nextOffset = 0) {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.set("kind", kind);
      if (restaurantId) params.set("restaurantId", restaurantId);
      if (status) params.set("status", status);
      if (paymentStatus) params.set("paymentStatus", paymentStatus);
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);
      params.set("limit", String(PAGE_SIZE));
      params.set("offset", String(nextOffset));

      const res = await fetch(`/api/admin/orders?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        result?: { total: number; items: UnifiedOrderItem[] };
        error?: string;
      };
      if (!res.ok || !json.result) {
        setError(json.error ?? "Failed to load orders.");
        return;
      }
      setTotal(json.result.total);
      setItems(json.result.items);
      setOffset(nextOffset);
    } catch {
      setError("Network error while loading orders.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-xs">
        <h1 className="text-xl font-bold text-cb-navy">
          Unified Order Monitoring (Read-Only)
        </h1>
        <p className="mt-1 text-xs text-cb-navy/70">
          Inspect individual and consolidated group orders across all restaurants without modifying order totals or payment records.
        </p>

        <div className="mt-4 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <select
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            className="rounded-lg border border-cb-grey px-2.5 py-2 text-xs text-cb-navy"
          >
            <option value="all">Individual + Group</option>
            <option value="individual">Individual Only</option>
            <option value="group">Group Only</option>
          </select>

          <select
            value={restaurantId}
            onChange={(e) => setRestaurantId(e.target.value)}
            className="rounded-lg border border-cb-grey px-2.5 py-2 text-xs text-cb-navy"
          >
            <option value="">All Restaurants</option>
            {restaurants.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-lg border border-cb-grey px-2.5 py-2 text-xs text-cb-navy"
          >
            <option value="">All Statuses</option>
            {[
              "pending",
              "confirmed",
              "preparing",
              "ready_for_pickup",
              "collected",
              "cancelled",
            ].map((s) => (
              <option key={s} value={s}>
                {s.replaceAll("_", " ")}
              </option>
            ))}
          </select>

          <select
            value={paymentStatus}
            onChange={(e) => setPaymentStatus(e.target.value)}
            className="rounded-lg border border-cb-grey px-2.5 py-2 text-xs text-cb-navy"
          >
            <option value="">All Payment States</option>
            <option value="paid">Paid (Demo)</option>
            <option value="pending">Pending</option>
            <option value="refunded">Refunded</option>
          </select>

          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            aria-label="Start date"
            className="rounded-lg border border-cb-grey px-2.5 py-2 text-xs text-cb-navy"
          />

          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            aria-label="End date"
            className="rounded-lg border border-cb-grey px-2.5 py-2 text-xs text-cb-navy"
          />

          <button
            type="button"
            disabled={loading}
            onClick={() => void loadPage(0)}
            className="rounded-lg bg-cb-orange px-4 py-2 text-xs font-semibold text-cb-white hover:bg-cb-orange/90 disabled:opacity-50"
          >
            {loading ? "Filtering..." : "Apply Filters"}
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-cb-grey bg-cb-white p-8 text-center text-sm text-cb-navy/70">
            No orders match your filters.
          </div>
        ) : (
          items.map((o) => {
            const expanded = expandedId === o.id;
            return (
              <div
                key={o.id}
                className="rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-cb-orange">
                        {o.pickup_code}
                      </span>
                      <span className="rounded-full bg-cb-navy/10 px-2 py-0.5 text-[10px] font-bold uppercase text-cb-navy">
                        {o.order_kind}
                      </span>
                      <span className="text-sm font-bold text-cb-navy">
                        {o.customer_label}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-cb-navy/70">
                      {o.restaurant_name} · {o.pickup_date}{" "}
                      {o.start_time.slice(0, 5)}–{o.end_time.slice(0, 5)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 text-right text-xs">
                    <div>
                      <p className="font-bold text-cb-navy">
                        ₹{Number(o.total_amount).toFixed(2)}
                      </p>
                      <p className="text-[11px] text-cb-navy/70">
                        {o.status.replaceAll("_", " ")} · {o.payment_status}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : o.id)}
                      className="rounded-lg border border-cb-grey px-3 py-1.5 font-semibold text-cb-navy hover:border-cb-orange"
                    >
                      {expanded ? "Hide Items" : "Inspect"}
                    </button>
                  </div>
                </div>

                {expanded ? (
                  <div className="mt-3 rounded-xl bg-cb-warm-white p-3 text-xs">
                    <p className="font-bold text-cb-navy">
                      Order ID: <span className="font-mono">{o.id}</span>
                    </p>
                    <ul className="mt-2 space-y-1">
                      {o.items.map((it, idx) => (
                        <li
                          key={`${o.id}-${idx}`}
                          className="flex justify-between text-cb-navy/85"
                        >
                          <span>
                            {it.quantity}× {it.item_name} (@ ₹
                            {Number(it.unit_price).toFixed(2)})
                          </span>
                          <span className="font-semibold">
                            ₹{Number(it.subtotal).toFixed(2)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            );
          })
        )}
      </div>

      <div className="flex items-center justify-between text-xs text-cb-navy/75">
        <span>
          Showing {items.length} of {total} orders
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={offset === 0 || loading}
            onClick={() => void loadPage(Math.max(0, offset - PAGE_SIZE))}
            className="rounded-lg border border-cb-grey bg-cb-white px-3 py-1.5 font-semibold text-cb-navy disabled:opacity-40"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={offset + PAGE_SIZE >= total || loading}
            onClick={() => void loadPage(offset + PAGE_SIZE)}
            className="rounded-lg border border-cb-grey bg-cb-white px-3 py-1.5 font-semibold text-cb-navy disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
