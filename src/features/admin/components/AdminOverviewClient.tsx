"use client";

import Link from "next/link";
import { useState } from "react";

export interface PlatformOverviewData {
  total_students: number;
  total_restaurants: number;
  active_restaurants: number;
  pending_restaurants: number;
  total_individual_orders: number;
  total_group_orders: number;
  active_subscriptions: number;
  completed_orders: number;
  cancelled_orders: number;
  recorded_simulated_payments: number;
  total_group_participants: number;
}

interface AdminOverviewClientProps {
  fullName: string;
  initialOverview: PlatformOverviewData | null;
  initialError: string | null;
}

function isoDateDaysAgo(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export function AdminOverviewClient({
  fullName,
  initialOverview,
  initialError,
}: AdminOverviewClientProps) {
  const [overview, setOverview] = useState<PlatformOverviewData | null>(
    initialOverview
  );
  const [preset, setPreset] = useState<
    "all" | "today" | "7d" | "30d" | "custom"
  >("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  async function fetchRange(start: string, end: string) {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (start) params.set("startDate", start);
      if (end) params.set("endDate", end);
      const res = await fetch(`/api/admin/overview?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        overview?: PlatformOverviewData;
        error?: string;
      };
      if (!res.ok || !json.overview) {
        setError(json.error ?? "Failed to load platform overview.");
        return;
      }
      setOverview(json.overview);
    } catch {
      setError("Network error while loading platform overview.");
    } finally {
      setLoading(false);
    }
  }

  function handlePreset(next: "all" | "today" | "7d" | "30d") {
    setPreset(next);
    const today = isoDateDaysAgo(0);
    if (next === "all") {
      setStartDate("");
      setEndDate("");
      void fetchRange("", "");
    } else if (next === "today") {
      setStartDate(today);
      setEndDate(today);
      void fetchRange(today, today);
    } else if (next === "7d") {
      const s = isoDateDaysAgo(7);
      setStartDate(s);
      setEndDate(today);
      void fetchRange(s, today);
    } else {
      const s = isoDateDaysAgo(30);
      setStartDate(s);
      setEndDate(today);
      void fetchRange(s, today);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="rounded-full bg-cb-navy/10 px-3 py-1 text-xs font-semibold text-cb-navy">
              Platform Management
            </span>
            <h1 className="mt-2 text-2xl font-bold text-cb-navy">
              Welcome, {fullName}
            </h1>
            <p className="mt-1 text-xs text-cb-navy/70">
              Live CampusBite database metrics across students, restaurants, orders, subscriptions, and group batches.
            </p>
          </div>
          <Link
            href="/admin/analytics"
            className="rounded-xl bg-cb-orange px-4 py-2 text-xs font-semibold text-cb-white hover:bg-cb-orange/90"
          >
            View Analytics →
          </Link>
        </div>

        {/* Date Range Filters */}
        <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-cb-grey pt-4">
          {(
            [
              { id: "all", label: "All Time" },
              { id: "today", label: "Today" },
              { id: "7d", label: "Last 7 Days" },
              { id: "30d", label: "Last 30 Days" },
            ] as const
          ).map((btn) => (
            <button
              key={btn.id}
              type="button"
              onClick={() => handlePreset(btn.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                preset === btn.id
                  ? "bg-cb-navy text-cb-white"
                  : "border border-cb-grey text-cb-navy hover:border-cb-orange"
              }`}
            >
              {btn.label}
            </button>
          ))}

          <div className="ml-auto flex flex-wrap items-end gap-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setPreset("custom");
                setStartDate(e.target.value);
              }}
              className="rounded-lg border border-cb-grey px-2.5 py-1.5 text-xs text-cb-navy"
            />
            <span className="text-xs text-cb-navy/60">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setPreset("custom");
                setEndDate(e.target.value);
              }}
              className="rounded-lg border border-cb-grey px-2.5 py-1.5 text-xs text-cb-navy"
            />
            <button
              type="button"
              disabled={loading}
              onClick={() => void fetchRange(startDate, endDate)}
              className="rounded-lg bg-cb-orange px-3 py-1.5 text-xs font-semibold text-cb-white hover:bg-cb-orange/90 disabled:opacity-50"
            >
              {loading ? "Loading..." : "Apply"}
            </button>
          </div>
        </div>
      </section>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {overview ? (
        <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {[
            { label: "Registered Students", value: overview.total_students },
            { label: "Total Restaurants", value: overview.total_restaurants },
            { label: "Active Restaurants", value: overview.active_restaurants },
            { label: "Pending Approvals", value: overview.pending_restaurants },
            {
              label: "Individual Orders",
              value: overview.total_individual_orders,
            },
            { label: "Group Orders", value: overview.total_group_orders },
            {
              label: "Active Subscriptions",
              value: overview.active_subscriptions,
            },
            { label: "Completed Orders", value: overview.completed_orders },
            { label: "Cancelled Orders", value: overview.cancelled_orders },
            {
              label: "Group Participants",
              value: overview.total_group_participants,
            },
            {
              label: "Recorded Simulated Payments (DEMO)",
              value: `₹${Number(overview.recorded_simulated_payments).toFixed(2)}`,
            },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs"
            >
              <span className="block text-[11px] font-semibold text-cb-navy/65">
                {kpi.label}
              </span>
              <span className="mt-1.5 block text-2xl font-bold text-cb-navy">
                {kpi.value}
              </span>
            </div>
          ))}
        </section>
      ) : null}

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          {
            title: "Restaurants",
            href: "/admin/restaurants",
            desc: "Approve, reject, suspend, and reactivate kitchens.",
          },
          {
            title: "Students",
            href: "/admin/students",
            desc: "Search student accounts and order/subscription counts.",
          },
          {
            title: "Restaurant Owners",
            href: "/admin/owners",
            desc: "Inspect owner mappings and reassign kitchen ownership.",
          },
          {
            title: "Unified Orders",
            href: "/admin/orders",
            desc: "Monitor individual and group orders with filters.",
          },
          {
            title: "Subscriptions",
            href: "/admin/subscriptions",
            desc: "Search monthly dabba plans and active schedules.",
          },
          {
            title: "Group Orders",
            href: "/admin/groups",
            desc: "Track group batches, participants, and discounts.",
          },
          {
            title: "Analytics",
            href: "/admin/analytics",
            desc: "Order, simulated revenue, and restaurant performance.",
          },
          {
            title: "Activity Logs",
            href: "/admin/logs",
            desc: "Audit trail of administrative actions.",
          },
        ].map((card) => (
          <Link
            key={card.href}
            href={card.href}
            className="rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs transition hover:border-cb-orange"
          >
            <h2 className="text-sm font-bold text-cb-navy">{card.title}</h2>
            <p className="mt-1 text-xs text-cb-navy/70">{card.desc}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
