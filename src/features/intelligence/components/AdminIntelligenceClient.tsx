"use client";

import { useState } from "react";

export interface SmartBatchSuggestion {
  restaurant_id: string;
  restaurant_name: string;
  pickup_slot_id: string;
  pickup_date: string;
  start_time: string;
  end_time: string;
  fulfilment_type: "pickup" | "delivery";
  destination_zone: string;
  order_count: number;
  total_items: number;
  estimated_prep_minutes: number;
  pickup_codes: string[];
  order_ids: string[];
}

export interface DemandIntelligenceData {
  lookback_days: number;
  total_historical_orders: number;
  data_sufficiency: "INSUFFICIENT_DATA" | "LOW_CONFIDENCE" | "BASELINE_READY";
  baseline_forecast: {
    method: string;
    avg_daily_orders: number;
    expected_next_day_orders: number;
    recommended_prep_capacity: number;
  };
  popular_restaurants: {
    restaurant_id: string;
    restaurant_name: string;
    order_count: number;
    simulated_revenue: number;
  }[];
  popular_menu_items: {
    menu_item_id: string;
    item_name: string;
    restaurant_name: string;
    total_quantity: number;
  }[];
  peak_pickup_slots: { slot_start: string; order_count: number }[];
  weekday_vs_weekend: { weekday_orders: number; weekend_orders: number };
  subscription_demand: {
    active_subscriptions: number;
    upcoming_7d_meals: number;
  };
  group_order_trends: {
    total_groups: number;
    active_or_submitted_groups: number;
    avg_participants: number;
  };
}

export interface SlotRecommendationItem {
  slot_id: string;
  pickup_date: string;
  start_time: string;
  end_time: string;
  capacity: number;
  current_bookings: number;
  remaining_capacity: number;
  utilization_pct: number;
  demand_flag: "FULL" | "HIGH_DEMAND" | "UNDERUTILIZED" | "NORMAL";
  suggested_capacity: number;
}

export interface AdminOpsIntelligence {
  summary: {
    total_orders: number;
    completed_orders: number;
    cancelled_orders: number;
    cancellation_rate_pct: number;
    gross_order_value: number;
    simulated_paid_total: number;
    pickup_orders: number;
    delivery_orders: number;
  };
  delivery_performance: {
    total_deliveries: number;
    otp_verified_count: number;
    partner_rejected_count: number;
    avg_delivery_minutes: number | null;
  };
  partner_loads: {
    id: string;
    full_name: string;
    active_load: number;
  }[];
  recommendations: {
    id: string;
    category: string;
    title: string;
    reason: string;
    advisory_only: boolean;
  }[];
}

interface AdminIntelligenceClientProps {
  initialBatches: SmartBatchSuggestion[];
  initialDemand: DemandIntelligenceData | null;
  initialSlots: SlotRecommendationItem[];
  initialOps: AdminOpsIntelligence | null;
  initialError: string | null;
}

export function AdminIntelligenceClient({
  initialBatches,
  initialDemand,
  initialSlots,
  initialOps,
  initialError,
}: AdminIntelligenceClientProps) {
  const [batches, setBatches] = useState(initialBatches);
  const [demand, setDemand] = useState(initialDemand);
  const [slots, setSlots] = useState(initialSlots);
  const [ops, setOps] = useState(initialOps);
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(null);

  async function refreshIntelligence(nextDays = days) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/intelligence?days=${nextDays}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        batches?: SmartBatchSuggestion[];
        demand?: DemandIntelligenceData;
        slotRecommendations?: SlotRecommendationItem[];
        operations?: AdminOpsIntelligence;
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Failed to refresh intelligence.");
        return;
      }
      setBatches(json.batches ?? []);
      setDemand(json.demand ?? null);
      setSlots(json.slotRecommendations ?? []);
      setOps(json.operations ?? null);
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmCapacity(slot: SlotRecommendationItem) {
    if (
      !window.confirm(
        `Confirm increasing capacity for ${slot.pickup_date} ${slot.start_time.slice(0, 5)} from ${slot.capacity} to ${slot.suggested_capacity}?`
      )
    ) {
      return;
    }
    setError(null);
    setNotice(null);
    const res = await fetch("/api/admin/pickup-hub", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "update_slot",
        slotId: slot.slot_id,
        capacity: slot.suggested_capacity,
        isActive: true,
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setError(json.error ?? "Failed to update slot capacity.");
      return;
    }
    setNotice(
      `Updated slot capacity for ${slot.pickup_date} ${slot.start_time.slice(0, 5)} to ${slot.suggested_capacity}.`
    );
    await refreshIntelligence(days);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-xs">
        <div>
          <span className="rounded-full bg-cb-orange/15 px-3 py-1 text-[11px] font-bold text-cb-orange">
            Phase 14 · Decision Intelligence
          </span>
          <h1 className="mt-2 text-xl font-bold text-cb-navy">
            Smart Campus Operations &amp; Forecasting
          </h1>
          <p className="text-xs text-cb-navy/70">
            Baseline historical forecasting, compatible batching suggestions, and advisory capacity recommendations. Payment figures reflect simulated demo payments.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={days}
            onChange={(e) => {
              const d = Number(e.target.value);
              setDays(d);
              void refreshIntelligence(d);
            }}
            className="rounded-lg border border-cb-grey px-3 py-2 text-xs text-cb-navy"
          >
            <option value={7}>Last 7 Days</option>
            <option value={30}>Last 30 Days</option>
            <option value={90}>Last 90 Days</option>
          </select>
          <button
            type="button"
            disabled={loading}
            onClick={() => void refreshIntelligence(days)}
            className="rounded-lg bg-cb-navy px-4 py-2 text-xs font-semibold text-cb-white"
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="rounded-xl border border-cb-teal/40 bg-cb-teal/10 px-4 py-3 text-sm text-cb-navy">
          {notice}
        </div>
      ) : null}

      {/* Smart Advisory Recommendations */}
      {ops ? (
        <section className="grid gap-4 md:grid-cols-3">
          {ops.recommendations.map((rec) => (
            <div
              key={rec.id}
              className="rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs"
            >
              <span className="rounded-full bg-cb-navy/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-cb-navy">
                {rec.category} · Advisory
              </span>
              <h2 className="mt-2 text-sm font-bold text-cb-navy">
                {rec.title}
              </h2>
              <p className="mt-1 text-xs text-cb-navy/70">{rec.reason}</p>
            </div>
          ))}
        </section>
      ) : null}

      {/* Operations & Fulfilment Split */}
      {ops ? (
        <section className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {[
            { label: "Total Orders", value: ops.summary.total_orders },
            { label: "Completed", value: ops.summary.completed_orders },
            {
              label: "Cancellation Rate",
              value: `${ops.summary.cancellation_rate_pct}%`,
            },
            {
              label: "Pickup vs Delivery",
              value: `${ops.summary.pickup_orders} / ${ops.summary.delivery_orders}`,
            },
            {
              label: "OTP Verified Deliveries",
              value: ops.delivery_performance.otp_verified_count,
            },
            {
              label: "Simulated Paid (DEMO)",
              value: `₹${Number(ops.summary.simulated_paid_total).toFixed(0)}`,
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
        </section>
      ) : null}

      {/* Demand Prediction & Baseline Forecast */}
      {demand ? (
        <section className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-cb-navy">
                Baseline Demand Prediction ({demand.lookback_days}d window)
              </h2>
              <p className="text-xs text-cb-navy/70">
                Method: {demand.baseline_forecast.method}
              </p>
            </div>
            <span
              className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                demand.data_sufficiency === "BASELINE_READY"
                  ? "bg-cb-teal/15 text-cb-teal"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {demand.data_sufficiency.replaceAll("_", " ")} (
              {demand.total_historical_orders} orders)
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-4 text-xs">
            <div className="rounded-xl bg-cb-warm-white p-3">
              <span className="text-cb-navy/65">Avg Daily Orders</span>
              <p className="mt-1 text-lg font-bold text-cb-navy">
                {demand.baseline_forecast.avg_daily_orders}
              </p>
            </div>
            <div className="rounded-xl bg-cb-warm-white p-3">
              <span className="text-cb-navy/65">Expected Next-Day Orders</span>
              <p className="mt-1 text-lg font-bold text-cb-orange">
                {demand.baseline_forecast.expected_next_day_orders}
              </p>
            </div>
            <div className="rounded-xl bg-cb-warm-white p-3">
              <span className="text-cb-navy/65">Recommended Prep Buffer</span>
              <p className="mt-1 text-lg font-bold text-cb-teal">
                {demand.baseline_forecast.recommended_prep_capacity} meals
              </p>
            </div>
            <div className="rounded-xl bg-cb-warm-white p-3">
              <span className="text-cb-navy/65">Weekday vs Weekend</span>
              <p className="mt-1 text-lg font-bold text-cb-navy">
                {demand.weekday_vs_weekend.weekday_orders} /{" "}
                {demand.weekday_vs_weekend.weekend_orders}
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <h3 className="text-xs font-bold uppercase text-cb-navy/70">
                Top Menu Items
              </h3>
              <ul className="mt-2 space-y-1 text-xs">
                {demand.popular_menu_items.slice(0, 5).map((m) => (
                  <li
                    key={m.menu_item_id}
                    className="flex justify-between rounded-lg bg-cb-warm-white px-3 py-1.5"
                  >
                    <span className="font-medium text-cb-navy">
                      {m.item_name} ({m.restaurant_name})
                    </span>
                    <span className="font-bold text-cb-orange">
                      {m.total_quantity} sold
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase text-cb-navy/70">
                Peak Pickup Windows
              </h3>
              <ul className="mt-2 space-y-1 text-xs">
                {demand.peak_pickup_slots.map((pk) => (
                  <li
                    key={pk.slot_start}
                    className="flex justify-between rounded-lg bg-cb-warm-white px-3 py-1.5"
                  >
                    <span className="font-medium text-cb-navy">
                      Slot starting {pk.slot_start}
                    </span>
                    <span className="font-bold text-cb-navy">
                      {pk.order_count} orders
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      ) : null}

      {/* Smart Order Batching Suggestions */}
      <section className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs">
        <h2 className="text-base font-bold text-cb-navy">
          Smart Order Batching Suggestions ({batches.length})
        </h2>
        <p className="mt-0.5 text-xs text-cb-navy/70">
          Groups active orders sharing the same restaurant, pickup slot, fulfilment mode, and destination zone without altering order statuses or IDs.
        </p>

        {batches.length === 0 ? (
          <p className="mt-4 text-xs text-cb-navy/65">
            No compatible multi-order batches currently active.
          </p>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {batches.map((b, i) => (
              <div
                key={`${b.restaurant_id}-${b.pickup_slot_id}-${b.destination_zone}-${i}`}
                className="rounded-xl border border-cb-grey bg-cb-warm-white p-4 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-cb-navy">{b.restaurant_name}</p>
                    <p className="text-cb-navy/75">
                      {b.pickup_date} · {b.start_time.slice(0, 5)}–
                      {b.end_time.slice(0, 5)} · {b.destination_zone}
                    </p>
                  </div>
                  <span className="rounded-full bg-cb-navy px-2.5 py-0.5 text-[10px] font-bold uppercase text-cb-white">
                    {b.order_count} orders ({b.fulfilment_type})
                  </span>
                </div>
                <p className="mt-2 text-cb-navy/80">
                  Items: <strong>{b.total_items}</strong> · Est. Prep:{" "}
                  <strong>~{b.estimated_prep_minutes} min</strong>
                </p>
                <p className="mt-1 font-mono text-[11px] text-cb-orange">
                  {b.pickup_codes.join(", ")}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Smart Pickup Slot Capacity Recommendations */}
      <section className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs">
        <h2 className="text-base font-bold text-cb-navy">
          Smart Pickup Slot Capacity Analysis
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-cb-grey text-cb-navy/60">
                <th className="py-2 pr-3">Date &amp; Window</th>
                <th className="py-2 pr-3">Booked / Cap</th>
                <th className="py-2 pr-3">Remaining</th>
                <th className="py-2 pr-3">Utilization</th>
                <th className="py-2 pr-3">Status Flag</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {slots.slice(0, 12).map((s) => (
                <tr key={s.slot_id} className="border-b border-cb-grey/60">
                  <td className="py-2 pr-3 font-semibold text-cb-navy">
                    {s.pickup_date} · {s.start_time.slice(0, 5)}–
                    {s.end_time.slice(0, 5)}
                  </td>
                  <td className="py-2 pr-3 text-cb-navy">
                    {s.current_bookings} / {s.capacity}
                  </td>
                  <td className="py-2 pr-3 font-semibold text-cb-teal">
                    {s.remaining_capacity}
                  </td>
                  <td className="py-2 pr-3 text-cb-navy">{s.utilization_pct}%</td>
                  <td className="py-2 pr-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        s.demand_flag === "FULL" ||
                        s.demand_flag === "HIGH_DEMAND"
                          ? "bg-cb-orange/15 text-cb-orange"
                          : s.demand_flag === "UNDERUTILIZED"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-cb-teal/15 text-cb-teal"
                      }`}
                    >
                      {s.demand_flag}
                    </span>
                  </td>
                  <td className="py-2 text-right">
                    {s.suggested_capacity > s.capacity ? (
                      <button
                        type="button"
                        onClick={() => void handleConfirmCapacity(s)}
                        className="rounded-lg bg-cb-orange px-2.5 py-1 text-[11px] font-semibold text-cb-white"
                      >
                        Approve +{s.suggested_capacity - s.capacity} Cap
                      </button>
                    ) : (
                      <span className="text-cb-navy/50">Optimal</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
