"use client";

import { useState } from "react";

export interface AdminAnalyticsData {
  orders_by_day: {
    day: string;
    order_count: number;
    simulated_revenue: number;
  }[];
  order_status_distribution: {
    status: string;
    count: number;
  }[];
  top_restaurants: {
    restaurant_id: string;
    restaurant_name: string;
    approval_status: string;
    order_count: number;
    simulated_revenue: number;
    available_items: number;
  }[];
  revenue_breakdown: {
    individual_orders_simulated: number;
    group_orders_simulated: number;
    subscriptions_simulated: number;
  };
  student_metrics: {
    total_students: number;
    repeat_order_students: number;
    group_participating_students: number;
  };
}

interface AdminAnalyticsClientProps {
  initialAnalytics: AdminAnalyticsData | null;
  initialError: string | null;
}

export function AdminAnalyticsClient({
  initialAnalytics,
  initialError,
}: AdminAnalyticsClientProps) {
  const [analytics, setAnalytics] = useState<AdminAnalyticsData | null>(
    initialAnalytics
  );
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  async function applyRange() {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (startDate) params.set("startDate", startDate);
      if (endDate) params.set("endDate", endDate);

      const res = await fetch(`/api/admin/analytics?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        analytics?: AdminAnalyticsData;
        error?: string;
      };
      if (!res.ok || !json.analytics) {
        setError(json.error ?? "Failed to load analytics.");
        return;
      }
      setAnalytics(json.analytics);
    } catch {
      setError("Network error while loading analytics.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-xs">
        <h1 className="text-xl font-bold text-cb-navy">
          Platform Analytics &amp; Insights
        </h1>
        <p className="mt-1 text-xs text-cb-navy/70">
          Computed directly from live PostgreSQL records. Payment figures represent{" "}
          <strong>recorded simulated demo payments</strong>, not real collected revenue.
        </p>

        <div className="mt-4 flex flex-wrap items-end gap-2">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded-lg border border-cb-grey px-3 py-1.5 text-xs text-cb-navy"
          />
          <span className="text-xs text-cb-navy/60">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="rounded-lg border border-cb-grey px-3 py-1.5 text-xs text-cb-navy"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => void applyRange()}
            className="rounded-lg bg-cb-orange px-4 py-1.5 text-xs font-semibold text-cb-white"
          >
            {loading ? "Refreshing..." : "Filter"}
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {analytics ? (
        <>
          {/* Simulated Revenue Breakdown & Student Metrics */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs">
              <h2 className="text-sm font-bold text-cb-navy">
                Recorded Simulated Payment Breakdown (DEMO)
              </h2>
              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex justify-between">
                  <dt className="text-cb-navy/70">Individual Orders (Simulated)</dt>
                  <dd className="font-bold text-cb-navy">
                    ₹
                    {Number(
                      analytics.revenue_breakdown.individual_orders_simulated
                    ).toFixed(2)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-cb-navy/70">Group Orders (Simulated)</dt>
                  <dd className="font-bold text-cb-navy">
                    ₹
                    {Number(
                      analytics.revenue_breakdown.group_orders_simulated
                    ).toFixed(2)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-cb-navy/70">Subscriptions (Simulated)</dt>
                  <dd className="font-bold text-cb-navy">
                    ₹
                    {Number(
                      analytics.revenue_breakdown.subscriptions_simulated
                    ).toFixed(2)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs">
              <h2 className="text-sm font-bold text-cb-navy">
                Student Participation Metrics
              </h2>
              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex justify-between">
                  <dt className="text-cb-navy/70">Registered Students</dt>
                  <dd className="font-bold text-cb-navy">
                    {analytics.student_metrics.total_students}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-cb-navy/70">Repeat Ordering Students (2+ orders)</dt>
                  <dd className="font-bold text-cb-teal">
                    {analytics.student_metrics.repeat_order_students}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-cb-navy/70">Group Ordering Participants</dt>
                  <dd className="font-bold text-cb-orange">
                    {analytics.student_metrics.group_participating_students}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Orders by Day & Status Distribution */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs">
              <h2 className="text-sm font-bold text-cb-navy">
                Orders Over Time (Daily)
              </h2>
              {analytics.orders_by_day.length === 0 ? (
                <p className="mt-3 text-xs text-cb-navy/65">No orders in range.</p>
              ) : (
                <ul className="mt-3 space-y-1.5 text-xs">
                  {analytics.orders_by_day.map((d) => (
                    <li
                      key={d.day}
                      className="flex justify-between rounded-lg bg-cb-warm-white px-3 py-1.5"
                    >
                      <span className="font-medium text-cb-navy">{d.day}</span>
                      <span className="font-semibold text-cb-navy">
                        {d.order_count} orders · ₹
                        {Number(d.simulated_revenue).toFixed(2)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs">
              <h2 className="text-sm font-bold text-cb-navy">
                Order Status Distribution
              </h2>
              {analytics.order_status_distribution.length === 0 ? (
                <p className="mt-3 text-xs text-cb-navy/65">No orders in range.</p>
              ) : (
                <ul className="mt-3 space-y-1.5 text-xs">
                  {analytics.order_status_distribution.map((s) => (
                    <li
                      key={s.status}
                      className="flex justify-between rounded-lg bg-cb-warm-white px-3 py-1.5"
                    >
                      <span className="font-medium uppercase text-cb-navy">
                        {s.status.replaceAll("_", " ")}
                      </span>
                      <span className="font-bold text-cb-navy">{s.count}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* Top Restaurants */}
          <div className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-cb-navy">
              Top Restaurants by Order Activity
            </h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-cb-grey text-cb-navy/60">
                    <th className="py-2 pr-3">Restaurant</th>
                    <th className="py-2 pr-3">Approval</th>
                    <th className="py-2 pr-3">Available Items</th>
                    <th className="py-2 pr-3">Orders</th>
                    <th className="py-2 text-right">Simulated Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.top_restaurants.map((r) => (
                    <tr key={r.restaurant_id} className="border-b border-cb-grey/60">
                      <td className="py-2 pr-3 font-semibold text-cb-navy">
                        {r.restaurant_name}
                      </td>
                      <td className="py-2 pr-3 uppercase text-cb-navy/75">
                        {r.approval_status}
                      </td>
                      <td className="py-2 pr-3 text-cb-navy/80">
                        {r.available_items}
                      </td>
                      <td className="py-2 pr-3 font-semibold text-cb-navy">
                        {r.order_count}
                      </td>
                      <td className="py-2 text-right font-bold text-cb-teal">
                        ₹{Number(r.simulated_revenue).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
