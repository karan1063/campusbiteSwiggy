"use client";

import { useEffect, useState, type FormEvent } from "react";

interface AdminCampaign {
  id: string;
  code: string;
  title: string;
  discount_type: string;
  discount_value: number;
  min_order_amount: number;
  campaign_scope: string;
  funding_source: string;
  restaurant_name: string | null;
  current_redemptions: number;
  total_redemption_limit: number | null;
  total_discount_value: number;
  platform_funded_total: number;
  restaurant_funded_total: number;
  is_active: boolean;
}

interface AdminOffersAnalytics {
  campaigns: AdminCampaign[];
  loyalty_summary: {
    total_outstanding_points: number;
    total_lifetime_earned: number;
    total_lifetime_redeemed: number;
    estimated_liability_inr: number;
  };
  referral_summary: {
    total_referrals: number;
    rewarded_referrals: number;
    pending_referrals: number;
  };
  abuse_audit: Array<{
    student_id: string;
    student_email: string;
    applied_count: number;
    reversed_count: number;
    total_discount_claimed: number;
  }>;
}

export function AdminOffersClient() {
  const [data, setData] = useState<AdminOffersAnalytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [discountType, setDiscountType] = useState("percentage");
  const [discountValue, setDiscountValue] = useState("15");
  const [minOrderAmount, setMinOrderAmount] = useState("149");
  const [campaignScope, setCampaignScope] = useState("platform");
  const [fundingSource, setFundingSource] = useState("platform");
  const [saving, setSaving] = useState(false);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/offers", { cache: "no-store" });
      const payload = (await res.json()) as AdminOffersAnalytics & {
        error?: string;
      };
      if (!res.ok) {
        setError(payload.error ?? "Failed to load admin offers analytics.");
      } else {
        setData(payload);
      }
    } catch {
      setError("Network error while loading admin offers.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const res = await fetch("/api/admin/offers", { cache: "no-store" });
        const payload = (await res.json()) as AdminOffersAnalytics & {
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setError(payload.error ?? "Failed to load admin offers analytics.");
        } else {
          setData(payload);
        }
      } catch {
        if (active) setError("Network error while loading admin offers.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  async function handleCreateCampaign(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          title,
          discountType,
          discountValue: Number(discountValue),
          minOrderAmount: Number(minOrderAmount || 0),
          campaignScope,
          fundingSource,
          isActive: true,
        }),
      });
      if (res.ok) {
        setCode("");
        setTitle("");
        await loadData();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(campaign: AdminCampaign) {
    await fetch("/api/admin/offers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: campaign.id, isActive: !campaign.is_active }),
    });
    await loadData();
  }

  if (loading && !data) {
    return (
      <div className="h-48 animate-pulse rounded-2xl border border-cb-grey bg-cb-white" />
    );
  }

  return (
    <div className="space-y-6">
      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          {error}
        </div>
      ) : null}

      {data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-cb-grey bg-cb-white p-4">
            <p className="text-xs font-semibold text-cb-navy/60">
              Active Campaigns
            </p>
            <p className="mt-1 text-2xl font-bold text-cb-navy">
              {data.campaigns.filter((c) => c.is_active).length} /{" "}
              {data.campaigns.length}
            </p>
          </div>
          <div className="rounded-2xl border border-cb-grey bg-cb-white p-4">
            <p className="text-xs font-semibold text-cb-navy/60">
              Loyalty Points Liability
            </p>
            <p className="mt-1 text-2xl font-bold text-cb-orange">
              {data.loyalty_summary.total_outstanding_points} pts
            </p>
            <p className="text-[11px] text-cb-navy/60">
              Est. &#8377;{data.loyalty_summary.estimated_liability_inr} (non-cash
              points)
            </p>
          </div>
          <div className="rounded-2xl border border-cb-grey bg-cb-white p-4">
            <p className="text-xs font-semibold text-cb-navy/60">
              Referrals (Rewarded / Total)
            </p>
            <p className="mt-1 text-2xl font-bold text-cb-teal">
              {data.referral_summary.rewarded_referrals} /{" "}
              {data.referral_summary.total_referrals}
            </p>
          </div>
          <div className="rounded-2xl border border-cb-grey bg-cb-white p-4">
            <p className="text-xs font-semibold text-cb-navy/60">
              Abuse Audit Flags
            </p>
            <p className="mt-1 text-2xl font-bold text-cb-navy">
              {data.abuse_audit.length}
            </p>
          </div>
        </div>
      ) : null}

      <form
        onSubmit={handleCreateCampaign}
        className="space-y-4 rounded-2xl border border-cb-grey bg-cb-white p-5"
      >
        <h2 className="text-base font-bold text-cb-navy">
          Create Platform / Campaign Coupon
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input
            type="text"
            required
            placeholder="Code (e.g. FEST25)"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="rounded-xl border border-cb-grey px-3 py-2 text-xs font-semibold uppercase"
          />
          <input
            type="text"
            required
            placeholder="Campaign title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-xl border border-cb-grey px-3 py-2 text-xs"
          />
          <select
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value)}
            className="rounded-xl border border-cb-grey px-3 py-2 text-xs font-semibold"
          >
            <option value="percentage">Percentage (%)</option>
            <option value="flat">Flat (₹)</option>
            <option value="free_delivery">Free Delivery</option>
          </select>
          <input
            type="number"
            required
            min={0}
            placeholder="Value"
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
            className="rounded-xl border border-cb-grey px-3 py-2 text-xs"
          />
          <input
            type="number"
            min={0}
            placeholder="Min Order (₹)"
            value={minOrderAmount}
            onChange={(e) => setMinOrderAmount(e.target.value)}
            className="rounded-xl border border-cb-grey px-3 py-2 text-xs"
          />
          <select
            value={campaignScope}
            onChange={(e) => setCampaignScope(e.target.value)}
            className="rounded-xl border border-cb-grey px-3 py-2 text-xs font-semibold"
          >
            <option value="platform">Platform-wide</option>
            <option value="first_order">First Order</option>
            <option value="subscription">Subscription</option>
            <option value="group_order">Group Order</option>
          </select>
          <select
            value={fundingSource}
            onChange={(e) => setFundingSource(e.target.value)}
            className="rounded-xl border border-cb-grey px-3 py-2 text-xs font-semibold"
          >
            <option value="platform">Platform Funded</option>
            <option value="shared">Shared (50/50)</option>
          </select>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-cb-orange px-4 py-2 text-xs font-bold text-cb-white hover:bg-cb-orange/90 disabled:opacity-50"
          >
            {saving ? "Creating..." : "Launch Campaign"}
          </button>
        </div>
      </form>

      {data ? (
        <div className="rounded-2xl border border-cb-grey bg-cb-white p-5">
          <h2 className="text-base font-bold text-cb-navy">
            Campaigns &amp; Financial Attribution
          </h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-cb-grey text-cb-navy/60">
                  <th className="py-2 pr-3">Code</th>
                  <th className="py-2 pr-3">Scope / Funding</th>
                  <th className="py-2 pr-3">Redemptions</th>
                  <th className="py-2 pr-3">Platform Share</th>
                  <th className="py-2 pr-3">Restaurant Share</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cb-grey/60">
                {data.campaigns.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 pr-3 font-mono font-bold text-cb-orange">
                      {c.code}
                    </td>
                    <td className="py-2.5 pr-3">
                      {c.campaign_scope} &middot; {c.funding_source}
                    </td>
                    <td className="py-2.5 pr-3">{c.current_redemptions}</td>
                    <td className="py-2.5 pr-3">
                      &#8377;{Number(c.platform_funded_total).toFixed(0)}
                    </td>
                    <td className="py-2.5 pr-3">
                      &#8377;{Number(c.restaurant_funded_total).toFixed(0)}
                    </td>
                    <td className="py-2.5">
                      <button
                        type="button"
                        onClick={() => void handleToggle(c)}
                        className="rounded-lg border border-cb-grey px-2.5 py-1 text-[11px] font-semibold hover:border-cb-orange"
                      >
                        {c.is_active ? "Deactivate" : "Activate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
