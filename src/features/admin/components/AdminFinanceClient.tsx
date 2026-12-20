"use client";

import { useEffect, useState, type FormEvent } from "react";

interface FinanceOverview {
  period: { start_date: string; end_date: string };
  summary: {
    gross_order_value: number;
    platform_commission: number;
    delivery_revenue: number;
    platform_funded_discounts: number;
    restaurant_funded_discounts: number;
    refund_totals: number;
    simulated_payments_received: number;
    actual_real_cash_received: number;
    restaurant_payable_total: number;
    outstanding_settlement_amount: number;
  };
  commission_rules: Array<{
    id: string;
    restaurant_name: string;
    commission_percent: number;
    effective_from: string;
    is_active: boolean;
  }>;
  settlements: Array<{
    id: string;
    restaurant_name: string;
    period_start: string;
    period_end: string;
    gross_order_value: number;
    commission_deducted: number;
    refund_adjustments: number;
    net_payable: number;
    status: "pending" | "approved" | "paid";
    payment_mode_note: string;
  }>;
  ledger: Array<{
    id: string;
    tx_type: string;
    restaurant_name: string | null;
    amount: number;
    funding_source: string;
    is_simulated: boolean;
    notes: string;
    created_at: string;
  }>;
  restaurants: Array<{ id: string; name: string }>;
}

export function AdminFinanceClient() {
  const [data, setData] = useState<FinanceOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [commRestId, setCommRestId] = useState("");
  const [commPercent, setCommPercent] = useState("12");
  const [settleRestId, setSettleRestId] = useState("");
  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");

  async function reload() {
    const res = await fetch("/api/admin/finance", { cache: "no-store" });
    if (!res.ok) return;
    const payload = (await res.json()) as FinanceOverview;
    setData(payload);
  }

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const res = await fetch("/api/admin/finance", { cache: "no-store" });
        const payload = (await res.json()) as FinanceOverview & {
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setError(payload.error ?? "Failed to load financial overview.");
        } else {
          setData(payload);
          if (payload.period) {
            setPeriodStart((prev) => prev || payload.period.start_date);
            setPeriodEnd((prev) => prev || payload.period.end_date);
          }
          if (payload.restaurants?.length > 0) {
            setSettleRestId(payload.restaurants[0].id);
          }
        }
      } catch {
        if (active) setError("Network error while loading financial data.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  async function handleSaveCommission(e: FormEvent) {
    e.preventDefault();
    await fetch("/api/admin/finance/commissions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        restaurantId: commRestId || null,
        commissionPercent: Number(commPercent),
      }),
    });
    await reload();
  }

  async function handleCreateSettlement(e: FormEvent) {
    e.preventDefault();
    if (!settleRestId) return;
    await fetch("/api/admin/finance/settlements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        restaurantId: settleRestId,
        periodStart,
        periodEnd,
      }),
    });
    await reload();
  }

  async function handleSettlementTransition(
    settlementId: string,
    nextStatus: "approved" | "paid"
  ) {
    await fetch("/api/admin/finance/settlements", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ settlementId, nextStatus }),
    });
    await reload();
  }

  if (loading) {
    return (
      <div className="h-48 animate-pulse rounded-2xl border border-cb-grey bg-cb-white" />
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
        Demo Payment Notice: All payment and settlement figures below represent
        simulated CampusBite transactions (`actual_real_cash_received = ₹0`).
        No real bank payout gateway is connected.
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          {error}
        </div>
      ) : null}

      {data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-cb-grey bg-cb-white p-4">
              <p className="text-xs font-semibold text-cb-navy/60">
                Gross Order Value (Simulated)
              </p>
              <p className="mt-1 text-2xl font-bold text-cb-navy">
                &#8377;{Number(data.summary.gross_order_value).toFixed(2)}
              </p>
            </div>
            <div className="rounded-2xl border border-cb-grey bg-cb-white p-4">
              <p className="text-xs font-semibold text-cb-navy/60">
                Platform Commission + Delivery
              </p>
              <p className="mt-1 text-2xl font-bold text-cb-teal">
                &#8377;
                {(
                  Number(data.summary.platform_commission) +
                  Number(data.summary.delivery_revenue)
                ).toFixed(2)}
              </p>
            </div>
            <div className="rounded-2xl border border-cb-grey bg-cb-white p-4">
              <p className="text-xs font-semibold text-cb-navy/60">
                Outstanding Restaurant Payable
              </p>
              <p className="mt-1 text-2xl font-bold text-cb-orange">
                &#8377;
                {Number(data.summary.outstanding_settlement_amount).toFixed(2)}
              </p>
            </div>
            <div className="rounded-2xl border border-cb-grey bg-cb-white p-4">
              <p className="text-xs font-semibold text-cb-navy/60">
                Refunds &amp; Discounts
              </p>
              <p className="mt-1 text-sm font-bold text-cb-navy">
                Refunds: &#8377;{Number(data.summary.refund_totals).toFixed(0)}{" "}
                &middot; Disc: &#8377;
                {(
                  Number(data.summary.platform_funded_discounts) +
                  Number(data.summary.restaurant_funded_discounts)
                ).toFixed(0)}
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Commission Rules */}
            <form
              onSubmit={handleSaveCommission}
              className="space-y-3 rounded-2xl border border-cb-grey bg-cb-white p-5"
            >
              <h2 className="text-base font-bold text-cb-navy">
                Commission Rules
              </h2>
              <div className="flex flex-wrap gap-2">
                <select
                  value={commRestId}
                  onChange={(e) => setCommRestId(e.target.value)}
                  className="rounded-xl border border-cb-grey px-3 py-2 text-xs font-semibold"
                >
                  <option value="">Platform Default Rule</option>
                  {data.restaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step="0.5"
                  value={commPercent}
                  onChange={(e) => setCommPercent(e.target.value)}
                  className="w-24 rounded-xl border border-cb-grey px-3 py-2 text-xs font-semibold"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-cb-navy px-4 py-2 text-xs font-bold text-cb-white"
                >
                  Save Rule (%)
                </button>
              </div>
              <div className="space-y-1.5 text-xs">
                {data.commission_rules.slice(0, 6).map((r) => (
                  <div
                    key={r.id}
                    className="flex justify-between rounded-lg bg-cb-warm-white/60 px-3 py-1.5"
                  >
                    <span className="font-semibold">{r.restaurant_name}</span>
                    <span className="font-bold text-cb-orange">
                      {r.commission_percent}%
                    </span>
                  </div>
                ))}
              </div>
            </form>

            {/* Settlement Generation */}
            <form
              onSubmit={handleCreateSettlement}
              className="space-y-3 rounded-2xl border border-cb-grey bg-cb-white p-5"
            >
              <h2 className="text-base font-bold text-cb-navy">
                Generate Restaurant Settlement
              </h2>
              <div className="grid gap-2 sm:grid-cols-3">
                <select
                  value={settleRestId}
                  onChange={(e) => setSettleRestId(e.target.value)}
                  className="rounded-xl border border-cb-grey px-3 py-2 text-xs font-semibold"
                >
                  {data.restaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={periodStart}
                  onChange={(e) => setPeriodStart(e.target.value)}
                  className="rounded-xl border border-cb-grey px-3 py-2 text-xs"
                />
                <input
                  type="date"
                  value={periodEnd}
                  onChange={(e) => setPeriodEnd(e.target.value)}
                  className="rounded-xl border border-cb-grey px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-cb-orange px-4 py-2 text-xs font-bold text-cb-white"
              >
                Create Pending Settlement
              </button>

              <div className="space-y-2 pt-2">
                {data.settlements.slice(0, 5).map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cb-grey/70 p-3 text-xs"
                  >
                    <div>
                      <p className="font-bold text-cb-navy">
                        {s.restaurant_name} &middot; &#8377;
                        {Number(s.net_payable).toFixed(2)}
                      </p>
                      <p className="text-[11px] text-cb-navy/60">
                        {s.period_start} to {s.period_end} &middot;{" "}
                        <span className="font-bold uppercase">{s.status}</span>
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      {s.status === "pending" ? (
                        <button
                          type="button"
                          onClick={() =>
                            void handleSettlementTransition(s.id, "approved")
                          }
                          className="rounded-lg bg-cb-navy px-2.5 py-1 text-[11px] font-semibold text-cb-white"
                        >
                          Approve
                        </button>
                      ) : null}
                      {s.status === "approved" ? (
                        <button
                          type="button"
                          onClick={() =>
                            void handleSettlementTransition(s.id, "paid")
                          }
                          className="rounded-lg bg-cb-teal px-2.5 py-1 text-[11px] font-semibold text-cb-white"
                        >
                          Mark Demo Paid
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </form>
          </div>

          {/* Financial Ledger + CSV Export */}
          <div className="rounded-2xl border border-cb-grey bg-cb-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-cb-navy">
                Auditable Financial Ledger
              </h2>
              <a
                href="/api/admin/finance?format=csv"
                className="rounded-xl border border-cb-navy px-3.5 py-1.5 text-xs font-semibold text-cb-navy hover:bg-cb-navy hover:text-cb-white"
              >
                Export CSV
              </a>
            </div>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-cb-grey text-cb-navy/60">
                    <th className="py-2 pr-3">Type</th>
                    <th className="py-2 pr-3">Restaurant</th>
                    <th className="py-2 pr-3">Amount</th>
                    <th className="py-2 pr-3">Source</th>
                    <th className="py-2">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cb-grey/60">
                  {data.ledger.slice(0, 20).map((row) => (
                    <tr key={row.id}>
                      <td className="py-2 pr-3 font-mono font-semibold text-cb-navy">
                        {row.tx_type}
                      </td>
                      <td className="py-2 pr-3">
                        {row.restaurant_name ?? "Platform"}
                      </td>
                      <td className="py-2 pr-3 font-bold">
                        &#8377;{Number(row.amount).toFixed(2)}
                      </td>
                      <td className="py-2 pr-3">{row.funding_source}</td>
                      <td className="py-2 text-cb-navy/75">{row.notes}</td>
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
