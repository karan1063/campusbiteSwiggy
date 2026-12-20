"use client";

import Link from "next/link";
import { useState } from "react";
import type { GroupOrderStatus } from "@/types/database";

export interface AdminGroupsOverview {
  total_groups: number;
  active_groups: number;
  completed_groups: number;
  cancelled_groups: number;
  total_participants: number;
  recorded_revenue: number;
  by_restaurant: {
    restaurant_id: string;
    restaurant_name: string;
    group_count: number;
    total_revenue: number;
  }[];
  groups: {
    id: string;
    group_name: string;
    restaurant_name: string;
    pickup_date: string;
    status: GroupOrderStatus;
    total_amount: number;
    participants: number;
  }[];
}

interface AdminGroupsClientProps {
  initialOverview: AdminGroupsOverview | null;
  restaurants: { id: string; name: string }[];
  initialError: string | null;
}

export function AdminGroupsClient({
  initialOverview,
  restaurants,
  initialError,
}: AdminGroupsClientProps) {
  const [overview, setOverview] = useState<AdminGroupsOverview | null>(
    initialOverview
  );
  const [restaurantId, setRestaurantId] = useState("");
  const [status, setStatus] = useState("");
  const [date, setDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  async function applyFilters(
    nextRest = restaurantId,
    nextStatus = status,
    nextDate = date
  ) {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (nextRest) params.set("restaurantId", nextRest);
      if (nextStatus) params.set("status", nextStatus);
      if (nextDate) params.set("date", nextDate);

      const res = await fetch(`/api/admin/groups?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        overview?: AdminGroupsOverview;
        error?: string;
      };
      if (!res.ok || !json.overview) {
        setError(json.error ?? "Failed to filter group orders.");
        return;
      }
      setOverview(json.overview);
    } catch {
      setError("Network error while filtering group orders.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-xs">
        <div>
          <Link
            href="/admin"
            className="text-xs font-semibold text-cb-orange hover:underline"
          >
            ← Back to Admin Dashboard
          </Link>
          <h1 className="mt-1 text-xl font-bold text-cb-navy">
            Group &amp; Bulk Ordering Overview
          </h1>
          <p className="text-xs text-cb-navy/70">
            Live metrics from Supabase group_orders, group_members, and simulated payments.
          </p>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {/* KPIs */}
      {overview ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "Total Groups", value: overview.total_groups },
            { label: "Active Groups", value: overview.active_groups },
            { label: "Completed", value: overview.completed_groups },
            { label: "Cancelled", value: overview.cancelled_groups },
            { label: "Participants", value: overview.total_participants },
            {
              label: "Recorded Revenue",
              value: `₹${Number(overview.recorded_revenue).toFixed(2)}`,
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs"
            >
              <span className="block text-[11px] font-semibold text-cb-navy/60">
                {kpi.label}
              </span>
              <span className="mt-1 block text-xl font-bold text-cb-navy">
                {kpi.value}
              </span>
            </div>
          ))}
        </div>
      ) : null}

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs">
        <div>
          <label className="block text-[11px] font-semibold text-cb-navy/70">
            Restaurant
          </label>
          <select
            value={restaurantId}
            onChange={(e) => setRestaurantId(e.target.value)}
            className="mt-1 rounded-lg border border-cb-grey px-3 py-1.5 text-xs text-cb-navy"
          >
            <option value="">All Restaurants</option>
            {restaurants.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-cb-navy/70">
            Status
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="mt-1 rounded-lg border border-cb-grey px-3 py-1.5 text-xs text-cb-navy"
          >
            <option value="">All Statuses</option>
            {[
              "open",
              "closing",
              "locked",
              "submitted",
              "preparing",
              "ready_for_pickup",
              "completed",
              "cancelled",
            ].map((s) => (
              <option key={s} value={s}>
                {s.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-cb-navy/70">
            Pickup Date
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 rounded-lg border border-cb-grey px-3 py-1.5 text-xs text-cb-navy"
          />
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => void applyFilters()}
          className="rounded-lg bg-cb-orange px-4 py-2 text-xs font-semibold text-cb-white hover:bg-cb-orange/90 disabled:opacity-50"
        >
          {loading ? "Filtering..." : "Apply Filters"}
        </button>
        <button
          type="button"
          onClick={() => {
            setRestaurantId("");
            setStatus("");
            setDate("");
            void applyFilters("", "", "");
          }}
          className="rounded-lg border border-cb-grey px-3 py-2 text-xs font-semibold text-cb-navy hover:border-cb-orange"
        >
          Reset
        </button>
      </div>

      {/* Distribution & Table */}
      {overview ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs">
            <h2 className="text-base font-bold text-cb-navy">
              By Restaurant
            </h2>
            {overview.by_restaurant.length === 0 ? (
              <p className="mt-3 text-xs text-cb-navy/65">No data yet.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-xs">
                {overview.by_restaurant.map((r) => (
                  <li
                    key={r.restaurant_id}
                    className="flex items-center justify-between rounded-lg bg-cb-warm-white px-3 py-2"
                  >
                    <span className="font-semibold text-cb-navy">
                      {r.restaurant_name} ({r.group_count})
                    </span>
                    <span className="font-bold text-cb-teal">
                      ₹{Number(r.total_revenue).toFixed(2)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs lg:col-span-2">
            <h2 className="text-base font-bold text-cb-navy">
              Group Orders ({overview.groups.length})
            </h2>
            {overview.groups.length === 0 ? (
              <p className="mt-3 text-xs text-cb-navy/65">
                No group orders match the selected filters.
              </p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-cb-grey text-cb-navy/60">
                      <th className="py-2 pr-3">Group</th>
                      <th className="py-2 pr-3">Restaurant</th>
                      <th className="py-2 pr-3">Pickup Date</th>
                      <th className="py-2 pr-3">Members</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overview.groups.map((g) => (
                      <tr key={g.id} className="border-b border-cb-grey/60">
                        <td className="py-2 pr-3 font-semibold text-cb-navy">
                          {g.group_name}
                        </td>
                        <td className="py-2 pr-3 text-cb-navy/80">
                          {g.restaurant_name}
                        </td>
                        <td className="py-2 pr-3 text-cb-navy/80">
                          {g.pickup_date}
                        </td>
                        <td className="py-2 pr-3 text-cb-navy/80">
                          {g.participants}
                        </td>
                        <td className="py-2 pr-3">
                          <span className="rounded-full bg-cb-navy/10 px-2 py-0.5 text-[10px] font-semibold uppercase text-cb-navy">
                            {g.status.replaceAll("_", " ")}
                          </span>
                        </td>
                        <td className="py-2 text-right font-bold text-cb-navy">
                          ₹{Number(g.total_amount).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
