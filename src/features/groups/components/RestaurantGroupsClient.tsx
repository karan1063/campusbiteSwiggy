"use client";

import { useState, type FormEvent } from "react";
import type { GroupOrderStatus } from "@/types/database";

export interface RestaurantGroupOrderItem {
  id: string;
  group_name: string;
  restaurant_id: string;
  restaurant_name: string;
  status: GroupOrderStatus;
  pickup_date: string;
  start_time: string;
  end_time: string;
  participant_count: number;
  paid_participants: number;
  subtotal_amount: number;
  discount_amount: number;
  total_amount: number;
  applied_discount_label: string | null;
  consolidated_order_id: string | null;
  rejection_reason: string | null;
  created_at: string;
  prep_items: {
    menu_item_id: string;
    item_name: string;
    total_quantity: number;
  }[];
}

export interface GroupDiscountRuleRow {
  id: string;
  restaurant_id: string;
  rule_name: string;
  min_meals: number;
  discount_percent: number;
  is_active: boolean;
}

interface RestaurantGroupsClientProps {
  initialGroupOrders: RestaurantGroupOrderItem[];
  restaurants: { id: string; name: string; is_active: boolean }[];
  initialDiscountRules: GroupDiscountRuleRow[];
  initialError: string | null;
}

export function RestaurantGroupsClient({
  initialGroupOrders,
  restaurants,
  initialDiscountRules,
  initialError,
}: RestaurantGroupsClientProps) {
  const [groupOrders, setGroupOrders] =
    useState<RestaurantGroupOrderItem[]>(initialGroupOrders);
  const [discountRules, setDiscountRules] =
    useState<GroupDiscountRuleRow[]>(initialDiscountRules);
  const [error, setError] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Discount rule form
  const [ruleRestaurantId, setRuleRestaurantId] = useState(
    restaurants[0]?.id ?? ""
  );
  const [ruleName, setRuleName] = useState("");
  const [minMeals, setMinMeals] = useState(5);
  const [discountPercent, setDiscountPercent] = useState(10);
  const [savingRule, setSavingRule] = useState(false);

  async function refreshData() {
    const res = await fetch("/api/restaurant/groups", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as {
        groupOrders?: RestaurantGroupOrderItem[];
        discountRules?: GroupDiscountRuleRow[];
      };
      if (Array.isArray(json.groupOrders)) setGroupOrders(json.groupOrders);
      if (Array.isArray(json.discountRules)) setDiscountRules(json.discountRules);
    }
  }

  async function handleStatusUpdate(
    groupId: string,
    nextStatus: "preparing" | "ready_for_pickup" | "cancelled"
  ) {
    let reason: string | undefined;
    if (nextStatus === "cancelled") {
      const input = window.prompt(
        "Enter a reason for rejecting this group order:"
      );
      if (!input || !input.trim()) {
        return;
      }
      reason = input.trim();
    }

    setBusyId(groupId);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/restaurant/groups/${groupId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nextStatus, reason }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to update group order status.");
        return;
      }
      setNotice(`Group order updated to ${nextStatus.replaceAll("_", " ")}.`);
      await refreshData();
    } catch {
      setError("Network error while updating group status.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveRule(e: FormEvent) {
    e.preventDefault();
    setSavingRule(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/restaurant/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: ruleRestaurantId,
          ruleName,
          minMeals,
          discountPercent,
          isActive: true,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to save discount rule.");
        return;
      }
      setRuleName("");
      setNotice("Bulk discount rule saved.");
      await refreshData();
    } catch {
      setError("Network error while saving discount rule.");
    } finally {
      setSavingRule(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-xs">
        <h1 className="text-xl font-bold text-cb-navy">
          Incoming Group Orders &amp; Bulk Discounts
        </h1>
        <p className="mt-1 text-xs text-cb-navy/70">
          View consolidated group preparation batches and configure bulk discount tiers for your assigned restaurant(s).
        </p>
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

      {/* Incoming Group Orders */}
      <section className="space-y-4">
        <h2 className="text-lg font-bold text-cb-navy">
          Submitted Group Batches ({groupOrders.length})
        </h2>

        {groupOrders.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-cb-grey bg-cb-white p-8 text-center text-sm text-cb-navy/70">
            No submitted group orders for your restaurant(s) yet.
          </div>
        ) : (
          <div className="grid gap-4">
            {groupOrders.map((g) => (
              <div
                key={g.id}
                className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-cb-navy">
                      {g.group_name}{" "}
                      <span className="text-xs font-medium text-cb-navy/60">
                        ({g.restaurant_name})
                      </span>
                    </h3>
                    <p className="mt-0.5 text-xs text-cb-navy/70">
                      Pickup: {g.pickup_date} · {g.start_time.slice(0, 5)}–
                      {g.end_time.slice(0, 5)} · {g.paid_participants}/
                      {g.participant_count} paid participants
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="inline-block rounded-full bg-cb-navy px-3 py-0.5 text-[11px] font-semibold uppercase text-cb-white">
                      {g.status.replaceAll("_", " ")}
                    </span>
                    <p className="mt-1 text-sm font-bold text-cb-navy">
                      ₹{Number(g.total_amount).toFixed(2)}
                    </p>
                    {g.applied_discount_label ? (
                      <p className="text-[11px] text-cb-teal">
                        {g.applied_discount_label} (-₹
                        {Number(g.discount_amount).toFixed(2)})
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Item-wise preparation summary */}
                <div className="mt-4 rounded-xl bg-cb-warm-white p-3">
                  <p className="text-xs font-bold text-cb-navy">
                    Item-Wise Preparation Summary
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {g.prep_items.map((item) => (
                      <span
                        key={item.menu_item_id}
                        className="rounded-lg border border-cb-grey bg-cb-white px-2.5 py-1 text-xs font-semibold text-cb-navy"
                      >
                        {item.total_quantity}× {item.item_name}
                      </span>
                    ))}
                  </div>
                </div>

                {g.rejection_reason ? (
                  <p className="mt-2 text-xs text-red-600">
                    Rejection Reason: {g.rejection_reason}
                  </p>
                ) : null}

                {/* Status Actions */}
                <div className="mt-4 flex flex-wrap gap-2">
                  {g.status === "submitted" ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === g.id}
                        onClick={() => void handleStatusUpdate(g.id, "preparing")}
                        className="rounded-lg bg-cb-orange px-4 py-2 text-xs font-semibold text-cb-white hover:bg-cb-orange/90 disabled:opacity-50"
                      >
                        Accept &amp; Start Preparing
                      </button>
                      <button
                        type="button"
                        disabled={busyId === g.id}
                        onClick={() => void handleStatusUpdate(g.id, "cancelled")}
                        className="rounded-lg border border-red-200 px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        Reject with Reason
                      </button>
                    </>
                  ) : null}

                  {g.status === "preparing" ? (
                    <button
                      type="button"
                      disabled={busyId === g.id}
                      onClick={() =>
                        void handleStatusUpdate(g.id, "ready_for_pickup")
                      }
                      className="rounded-lg bg-cb-teal px-4 py-2 text-xs font-semibold text-cb-white hover:bg-cb-teal/90 disabled:opacity-50"
                    >
                      Mark Ready for Pickup
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bulk Discount Rules Config */}
      <section className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs">
        <h2 className="text-base font-bold text-cb-navy">
          Configure Bulk Order Discount Rules
        </h2>
        <p className="mt-1 text-xs text-cb-navy/70">
          Offer automatic server-side discounts when a group order reaches a meal quantity threshold.
        </p>

        {restaurants.length === 0 ? (
          <p className="mt-3 text-xs text-cb-navy/65">
            No restaurants assigned to this owner account.
          </p>
        ) : (
          <form
            onSubmit={handleSaveRule}
            className="mt-4 grid gap-3 sm:grid-cols-4"
          >
            <select
              value={ruleRestaurantId}
              onChange={(e) => setRuleRestaurantId(e.target.value)}
              className="rounded-lg border border-cb-grey px-3 py-2 text-xs text-cb-navy"
            >
              {restaurants.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={ruleName}
              onChange={(e) => setRuleName(e.target.value)}
              placeholder="Rule Name (e.g. 10+ Meals 15% Off)"
              className="rounded-lg border border-cb-grey px-3 py-2 text-xs text-cb-navy"
            />
            <div className="flex gap-2">
              <input
                type="number"
                min={2}
                required
                value={minMeals}
                onChange={(e) => setMinMeals(Number(e.target.value))}
                placeholder="Min Meals"
                className="w-1/2 rounded-lg border border-cb-grey px-2.5 py-2 text-xs text-cb-navy"
              />
              <input
                type="number"
                min={1}
                max={50}
                required
                value={discountPercent}
                onChange={(e) => setDiscountPercent(Number(e.target.value))}
                placeholder="% Off"
                className="w-1/2 rounded-lg border border-cb-grey px-2.5 py-2 text-xs text-cb-navy"
              />
            </div>
            <button
              type="submit"
              disabled={savingRule}
              className="rounded-lg bg-cb-navy px-4 py-2 text-xs font-semibold text-cb-white hover:bg-cb-navy/90 disabled:opacity-50"
            >
              {savingRule ? "Saving..." : "Save Rule"}
            </button>
          </form>
        )}

        {discountRules.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {discountRules.map((rule) => (
              <span
                key={rule.id}
                className="rounded-lg border border-cb-teal/30 bg-cb-teal/10 px-3 py-1.5 text-xs font-semibold text-cb-navy"
              >
                {rule.rule_name} · {rule.min_meals}+ meals →{" "}
                {rule.discount_percent}% off
              </span>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
