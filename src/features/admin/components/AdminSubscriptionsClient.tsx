"use client";

import { useState, type FormEvent } from "react";

export interface AdminSubOverview {
  total_subscriptions: number;
  active_subscriptions: number;
  paused_subscriptions: number;
  expired_subscriptions: number;
  cancelled_subscriptions: number;
  recorded_payment_total: number;
  by_restaurant: {
    restaurant_id: string;
    restaurant_name: string;
    total_count: number;
    active_count: number;
    paid_total: number;
  }[];
}

export interface AdminSubListItem {
  id: string;
  plan_name: string;
  meal_type: string;
  price: number;
  payment_status: string;
  status: string;
  start_date: string;
  end_date: string;
  student_name: string;
  student_email: string;
  restaurant_name: string | null;
  upcoming_meals: number;
}

interface AdminSubscriptionsClientProps {
  overview: AdminSubOverview | null;
  initialTotal: number;
  initialItems: AdminSubListItem[];
  initialError: string | null;
}

const PAGE_SIZE = 15;

export function AdminSubscriptionsClient({
  overview,
  initialTotal,
  initialItems,
  initialError,
}: AdminSubscriptionsClientProps) {
  const [items, setItems] = useState<AdminSubListItem[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  async function loadPage(
    nextOffset = 0,
    nextSearch = search,
    nextStatus = status
  ) {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (nextSearch.trim()) params.set("search", nextSearch.trim());
      if (nextStatus) params.set("status", nextStatus);
      params.set("limit", String(PAGE_SIZE));
      params.set("offset", String(nextOffset));

      const res = await fetch(`/api/admin/subscriptions?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        list?: { total: number; items: AdminSubListItem[] };
        error?: string;
      };
      if (!res.ok || !json.list) {
        setError(json.error ?? "Failed to load subscriptions.");
        return;
      }
      setTotal(json.list.total);
      setItems(json.list.items);
      setOffset(nextOffset);
    } catch {
      setError("Network error while loading subscriptions.");
    } finally {
      setLoading(false);
    }
  }

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    void loadPage(0, search, status);
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-xs">
        <h1 className="text-xl font-bold text-cb-navy">
          Subscription Overview (Read-Only)
        </h1>
        <p className="mt-1 text-xs text-cb-navy/70">
          Monitor Monthly Dabba plans, active/paused/cancelled counts, and recorded simulated payments.
        </p>
      </div>

      {overview ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "Total", value: overview.total_subscriptions },
            { label: "Active", value: overview.active_subscriptions },
            { label: "Paused", value: overview.paused_subscriptions },
            { label: "Expired", value: overview.expired_subscriptions },
            { label: "Cancelled", value: overview.cancelled_subscriptions },
            {
              label: "Simulated Paid",
              value: `₹${Number(overview.recorded_payment_total).toFixed(2)}`,
            },
          ].map((k) => (
            <div
              key={k.label}
              className="rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs"
            >
              <span className="block text-[11px] font-semibold text-cb-navy/60">
                {k.label}
              </span>
              <span className="mt-1 block text-xl font-bold text-cb-navy">
                {k.value}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      <form
        onSubmit={handleSearch}
        className="flex flex-wrap gap-2 rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs"
      >
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by student, restaurant, or plan..."
          className="min-w-[220px] flex-1 rounded-lg border border-cb-grey px-3 py-2 text-xs text-cb-navy"
        />
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            void loadPage(0, search, e.target.value);
          }}
          className="rounded-lg border border-cb-grey px-3 py-2 text-xs text-cb-navy"
        >
          <option value="">All Statuses</option>
          <option value="active">Active</option>
          <option value="paused">Paused</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <button
          type="submit"
          disabled={loading}
          className="rounded-lg bg-cb-orange px-4 py-2 text-xs font-semibold text-cb-white"
        >
          {loading ? "Loading..." : "Search"}
        </button>
      </form>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs">
        {items.length === 0 ? (
          <p className="py-6 text-center text-sm text-cb-navy/70">
            No subscriptions match your search.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-cb-grey text-cb-navy/60">
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 pr-3">Restaurant &amp; Plan</th>
                  <th className="py-2 pr-3">Dates</th>
                  <th className="py-2 pr-3">Upcoming Meals</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Price</th>
                </tr>
              </thead>
              <tbody>
                {items.map((s) => (
                  <tr key={s.id} className="border-b border-cb-grey/60">
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-cb-navy">
                        {s.student_name}
                      </p>
                      <p className="text-[11px] text-cb-navy/60">
                        {s.student_email}
                      </p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-cb-navy">
                        {s.restaurant_name ?? "CampusBite Partner"}
                      </p>
                      <p className="text-[11px] text-cb-navy/65">
                        {s.plan_name} ({s.meal_type})
                      </p>
                    </td>
                    <td className="py-2.5 pr-3 text-cb-navy/80">
                      {s.start_date} → {s.end_date}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-cb-teal">
                      {s.upcoming_meals}
                    </td>
                    <td className="py-2.5 pr-3 uppercase font-semibold text-cb-navy">
                      {s.status}
                    </td>
                    <td className="py-2.5 text-right font-bold text-cb-navy">
                      ₹{Number(s.price).toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between text-xs text-cb-navy/75">
        <span>
          Showing {items.length} of {total} subscriptions
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={offset === 0 || loading}
            onClick={() =>
              void loadPage(Math.max(0, offset - PAGE_SIZE), search, status)
            }
            className="rounded-lg border border-cb-grey bg-cb-white px-3 py-1.5 font-semibold text-cb-navy disabled:opacity-40"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={offset + PAGE_SIZE >= total || loading}
            onClick={() => void loadPage(offset + PAGE_SIZE, search, status)}
            className="rounded-lg border border-cb-grey bg-cb-white px-3 py-1.5 font-semibold text-cb-navy disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
