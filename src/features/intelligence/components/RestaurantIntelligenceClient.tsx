"use client";

import { useState } from "react";
import type { SmartBatchSuggestion } from "@/features/intelligence/components/AdminIntelligenceClient";

export interface RestaurantPrepIntel {
  restaurant_id: string;
  pending_orders: number;
  preparing_orders: number;
  ready_orders: number;
  active_group_orders: number;
  due_subscription_meals_today: number;
  prep_history_samples: number;
  estimated_avg_prep_minutes: number;
  prep_estimate_source: "HISTORICAL_AVERAGE" | "BASELINE_ESTIMATE";
  priority_queue: {
    order_id: string;
    pickup_code: string;
    order_status: string;
    fulfilment_type: string;
    pickup_date: string;
    start_time: string;
    created_at: string;
  }[];
}

interface RestaurantIntelligenceClientProps {
  restaurants: { id: string; name: string }[];
  initialRestaurantId: string;
  initialPrep: RestaurantPrepIntel | null;
  initialBatches: SmartBatchSuggestion[];
  initialError: string | null;
}

export function RestaurantIntelligenceClient({
  restaurants,
  initialRestaurantId,
  initialPrep,
  initialBatches,
  initialError,
}: RestaurantIntelligenceClientProps) {
  const [selectedId, setSelectedId] = useState(initialRestaurantId);
  const [prep, setPrep] = useState<RestaurantPrepIntel | null>(initialPrep);
  const [batches, setBatches] =
    useState<SmartBatchSuggestion[]>(initialBatches);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  async function loadRestaurantIntel(restaurantId: string) {
    setSelectedId(restaurantId);
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/restaurant/intelligence?restaurantId=${encodeURIComponent(restaurantId)}`,
        { cache: "no-store" }
      );
      const json = (await res.json()) as {
        prep?: RestaurantPrepIntel | null;
        batches?: SmartBatchSuggestion[];
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Failed to load preparation intelligence.");
        return;
      }
      setPrep(json.prep ?? null);
      setBatches(json.batches ?? []);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-xs">
        <div>
          <span className="rounded-full bg-cb-orange/15 px-3 py-1 text-[11px] font-bold text-cb-orange">
            Phase 14 · Kitchen Workload
          </span>
          <h1 className="mt-2 text-xl font-bold text-cb-navy">
            Restaurant Preparation Intelligence
          </h1>
          <p className="text-xs text-cb-navy/70">
            Live kitchen workload, suggested preparation priority, and compatible batching insights. Prep estimates are advisory only, not guaranteed delivery times.
          </p>
        </div>

        {restaurants.length > 1 ? (
          <select
            value={selectedId}
            onChange={(e) => void loadRestaurantIntel(e.target.value)}
            className="rounded-xl border border-cb-grey px-3 py-2 text-xs font-semibold text-cb-navy"
          >
            {restaurants.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      {loading ? (
        <p className="text-xs text-cb-navy/60">Refreshing workload...</p>
      ) : null}

      {prep ? (
        <>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { label: "Pending / Confirmed", value: prep.pending_orders },
              { label: "Preparing", value: prep.preparing_orders },
              { label: "Ready for Pickup", value: prep.ready_orders },
              { label: "Active Group Batches", value: prep.active_group_orders },
              {
                label: "Due Dabba Meals Today",
                value: prep.due_subscription_meals_today,
              },
              {
                label: `Est. Avg Prep (${prep.prep_estimate_source === "HISTORICAL_AVERAGE" ? `${prep.prep_history_samples} samples` : "Baseline"})`,
                value: `~${prep.estimated_avg_prep_minutes} min`,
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

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Suggested Preparation Priority */}
            <section className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs">
              <h2 className="text-base font-bold text-cb-navy">
                Suggested Preparation Priority ({prep.priority_queue.length})
              </h2>
              <p className="mt-0.5 text-xs text-cb-navy/65">
                Ordered by earliest scheduled pickup window and placement time.
              </p>

              {prep.priority_queue.length === 0 ? (
                <p className="mt-4 text-xs text-cb-navy/60">
                  No active orders in your kitchen queue.
                </p>
              ) : (
                <ul className="mt-3 space-y-2 text-xs">
                  {prep.priority_queue.map((q, idx) => (
                    <li
                      key={q.order_id}
                      className="flex items-center justify-between rounded-xl bg-cb-warm-white px-3 py-2"
                    >
                      <div>
                        <span className="mr-2 font-bold text-cb-orange">
                          #{idx + 1}
                        </span>
                        <span className="font-mono font-bold text-cb-navy">
                          {q.pickup_code}
                        </span>{" "}
                        <span className="text-cb-navy/70">
                          ({q.fulfilment_type})
                        </span>
                      </div>
                      <span className="text-cb-navy/80">
                        {q.pickup_date} {q.start_time.slice(0, 5)} ·{" "}
                        <strong className="uppercase">{q.order_status}</strong>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Compatible Order Batches */}
            <section className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs">
              <h2 className="text-base font-bold text-cb-navy">
                Compatible Kitchen Batch Suggestions ({batches.length})
              </h2>
              <p className="mt-0.5 text-xs text-cb-navy/65">
                Advisory batches grouping orders for the same pickup slot &amp; destination.
              </p>

              {batches.length === 0 ? (
                <p className="mt-4 text-xs text-cb-navy/60">
                  No multi-order batches currently suggested.
                </p>
              ) : (
                <div className="mt-3 space-y-2 text-xs">
                  {batches.map((b, i) => (
                    <div
                      key={`${b.pickup_slot_id}-${b.destination_zone}-${i}`}
                      className="rounded-xl border border-cb-grey bg-cb-warm-white p-3"
                    >
                      <div className="flex justify-between font-bold text-cb-navy">
                        <span>
                          {b.pickup_date} {b.start_time.slice(0, 5)} ·{" "}
                          {b.destination_zone}
                        </span>
                        <span className="text-cb-teal">
                          {b.order_count} orders ({b.total_items} items)
                        </span>
                      </div>
                      <p className="mt-1 font-mono text-[11px] text-cb-orange">
                        {b.pickup_codes.join(", ")} · Est. ~
                        {b.estimated_prep_minutes} min
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      ) : (
        <div className="rounded-2xl border border-dashed border-cb-grey bg-cb-white p-8 text-center text-sm text-cb-navy/70">
          No assigned restaurant found for this owner account.
        </div>
      )}
    </div>
  );
}
