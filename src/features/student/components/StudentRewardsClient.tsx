"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import type {
  SmartOfferItem,
  StudentLoyaltyAndReferrals,
} from "@/types/offers";

export function StudentRewardsClient() {
  const [offers, setOffers] = useState<SmartOfferItem[]>([]);
  const [loyalty, setLoyalty] = useState<StudentLoyaltyAndReferrals | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [claimCode, setClaimCode] = useState("");
  const [claimMsg, setClaimMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [claiming, setClaiming] = useState(false);

  async function loadData() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/student/offers", { cache: "no-store" });
      const payload = (await res.json()) as {
        offers?: SmartOfferItem[];
        loyalty?: StudentLoyaltyAndReferrals;
        error?: string;
      };
      if (!res.ok) {
        setError(payload.error ?? "Failed to load offers & rewards.");
      } else {
        setOffers(payload.offers ?? []);
        setLoyalty(payload.loyalty ?? null);
      }
    } catch {
      setError("Network error while loading offers & rewards.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const res = await fetch("/api/student/offers", { cache: "no-store" });
        const payload = (await res.json()) as {
          offers?: SmartOfferItem[];
          loyalty?: StudentLoyaltyAndReferrals;
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setError(payload.error ?? "Failed to load offers & rewards.");
        } else {
          setOffers(payload.offers ?? []);
          setLoyalty(payload.loyalty ?? null);
        }
      } catch {
        if (active) setError("Network error while loading offers & rewards.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  async function handleCopy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch {
      setCopiedCode(code);
    }
  }

  async function handleClaimReferral(e: FormEvent) {
    e.preventDefault();
    if (!claimCode.trim()) return;
    setClaiming(true);
    setClaimMsg(null);
    try {
      const res = await fetch("/api/student/referrals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ referralCode: claimCode.trim() }),
      });
      const payload = (await res.json()) as {
        claimed?: boolean;
        error?: string;
      };
      if (!res.ok) {
        setClaimMsg({
          type: "error",
          text: payload.error ?? "Could not claim referral code.",
        });
      } else {
        setClaimMsg({
          type: "success",
          text: "Referral code claimed! Points will be credited after your first completed order.",
        });
        setClaimCode("");
        await loadData();
      }
    } catch {
      setClaimMsg({
        type: "error",
        text: "Network error while claiming referral.",
      });
    } finally {
      setClaiming(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-32 animate-pulse rounded-2xl border border-cb-grey bg-cb-white" />
        <div className="h-64 animate-pulse rounded-2xl border border-cb-grey bg-cb-white" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-700">
          {error}
        </div>
      ) : null}

      {/* Loyalty Points Summary */}
      {loyalty ? (
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-cb-orange/40 bg-gradient-to-br from-cb-navy to-cb-navy/95 p-5 text-cb-white">
            <p className="text-xs font-semibold uppercase tracking-wide text-cb-orange">
              Available Reward Points
            </p>
            <p className="mt-2 text-3xl font-bold">
              {loyalty.account.available_points} pts
            </p>
            <p className="mt-1 text-xs text-cb-white/75">
              Worth &#8377;
              {(
                loyalty.account.available_points *
                loyalty.account.point_value_inr
              ).toFixed(0)}{" "}
              (up to {loyalty.account.max_redeem_percent}% per order)
            </p>
          </div>

          <div className="rounded-2xl border border-cb-grey bg-cb-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-cb-navy/60">
              Lifetime Earned
            </p>
            <p className="mt-2 text-2xl font-bold text-cb-teal">
              +{loyalty.account.lifetime_earned} pts
            </p>
            <p className="mt-1 text-xs text-cb-navy/65">
              Earn {loyalty.account.points_per_100_inr} pts per &#8377;100 on
              completed orders
            </p>
          </div>

          <div className="rounded-2xl border border-cb-grey bg-cb-white p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-cb-navy/60">
              Lifetime Redeemed
            </p>
            <p className="mt-2 text-2xl font-bold text-cb-navy">
              {loyalty.account.lifetime_redeemed} pts
            </p>
            <p className="mt-1 text-xs text-cb-navy/65">
              Cancelled orders automatically refund redeemed points
            </p>
          </div>
        </section>
      ) : null}

      {/* Smart Offer Recommendations */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-cb-navy">
              Smart Offers &amp; Eligible Coupons
            </h2>
            <p className="text-xs text-cb-navy/65">
              Personalized based on your order eligibility, saved budget, and
              active campus campaigns.
            </p>
          </div>
          <Link
            href="/student/checkout"
            className="rounded-xl bg-cb-orange px-4 py-2 text-xs font-bold text-cb-white hover:bg-cb-orange/90"
          >
            Go to Checkout &rarr;
          </Link>
        </div>

        {offers.length === 0 ? (
          <div className="rounded-2xl border border-cb-grey bg-cb-white p-6 text-xs text-cb-navy/70">
            No active coupons available right now.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {offers.map((offer) => (
              <div
                key={offer.id}
                className="flex flex-col justify-between rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-lg bg-cb-orange/15 px-2.5 py-1 font-mono text-xs font-bold text-cb-orange">
                      {offer.code}
                    </span>
                    <span className="rounded-full bg-cb-warm-white px-2.5 py-0.5 text-[10px] font-semibold uppercase text-cb-navy/70">
                      {offer.funding_source} funded
                    </span>
                  </div>
                  <h3 className="mt-2.5 text-sm font-bold text-cb-navy">
                    {offer.title}
                  </h3>
                  <p className="mt-1 text-xs text-cb-navy/70">
                    {offer.description}
                  </p>
                  <p className="mt-2 rounded-lg bg-cb-warm-white px-2.5 py-1.5 text-[11px] font-medium text-cb-teal">
                    {offer.reason}
                  </p>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-cb-grey/60 pt-3">
                  <span className="text-[11px] text-cb-navy/60">
                    Min order: &#8377;{Number(offer.min_order_amount).toFixed(0)}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopy(offer.code)}
                    className="rounded-lg border border-cb-navy px-3 py-1 text-[11px] font-semibold text-cb-navy transition-colors hover:bg-cb-navy hover:text-cb-white"
                  >
                    {copiedCode === offer.code ? "Copied!" : "Copy Code"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Referral Program */}
      {loyalty ? (
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-cb-grey bg-cb-white p-5">
            <h2 className="text-base font-bold text-cb-navy">
              Invite Friends &amp; Earn Points
            </h2>
            <p className="mt-1 text-xs text-cb-navy/70">
              {loyalty.referral_rules.condition}. You earn{" "}
              <span className="font-bold text-cb-teal">
                {loyalty.referral_rules.referrer_points} pts
              </span>{" "}
              and your friend gets{" "}
              <span className="font-bold text-cb-orange">
                {loyalty.referral_rules.referee_points} pts
              </span>
              .
            </p>

            <div className="mt-4 flex items-center justify-between rounded-xl border border-cb-orange/40 bg-cb-warm-white px-4 py-3">
              <div>
                <p className="text-[10px] font-bold uppercase text-cb-navy/60">
                  Your Unique Referral Code
                </p>
                <p className="font-mono text-lg font-bold text-cb-orange">
                  {loyalty.referral_code}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopy(loyalty.referral_code)}
                className="rounded-xl bg-cb-orange px-3.5 py-2 text-xs font-bold text-cb-white hover:bg-cb-orange/90"
              >
                {copiedCode === loyalty.referral_code ? "Copied!" : "Share Code"}
              </button>
            </div>

            {!loyalty.claimed_referral ? (
              <form onSubmit={handleClaimReferral} className="mt-4 space-y-2">
                <label
                  htmlFor="claim-ref-input"
                  className="block text-xs font-semibold text-cb-navy"
                >
                  Have a friend&apos;s referral code? (New students before 1st
                  order)
                </label>
                <div className="flex gap-2">
                  <input
                    id="claim-ref-input"
                    type="text"
                    value={claimCode}
                    onChange={(e) => setClaimCode(e.target.value.toUpperCase())}
                    placeholder="CBREF-XXXXXX"
                    className="w-full rounded-xl border border-cb-grey bg-cb-warm-white/60 px-3 py-2 text-xs font-semibold uppercase text-cb-navy outline-none focus:border-cb-orange"
                  />
                  <button
                    type="submit"
                    disabled={claiming || !claimCode.trim()}
                    className="shrink-0 rounded-xl bg-cb-navy px-4 py-2 text-xs font-semibold text-cb-white disabled:opacity-50"
                  >
                    {claiming ? "Claiming..." : "Claim"}
                  </button>
                </div>
                {claimMsg ? (
                  <p
                    className={`text-xs font-medium ${
                      claimMsg.type === "success"
                        ? "text-cb-teal"
                        : "text-red-600"
                    }`}
                  >
                    {claimMsg.text}
                  </p>
                ) : null}
              </form>
            ) : (
              <div className="mt-4 rounded-xl bg-cb-teal/10 p-3 text-xs text-cb-teal">
                Claimed referral{" "}
                <span className="font-mono font-bold">
                  {loyalty.claimed_referral.referral_code}
                </span>{" "}
                &middot; Status:{" "}
                <span className="font-bold uppercase">
                  {loyalty.claimed_referral.status}
                </span>
              </div>
            )}
          </div>

          {/* Referral History & Points Ledger */}
          <div className="rounded-2xl border border-cb-grey bg-cb-white p-5">
            <h2 className="text-base font-bold text-cb-navy">
              Points Ledger &amp; Referral History
            </h2>
            {loyalty.transactions.length === 0 &&
            loyalty.referrals.length === 0 ? (
              <p className="mt-3 text-xs text-cb-navy/65">
                No points transactions or referrals yet. Complete an order to
                start earning!
              </p>
            ) : (
              <div className="mt-3 space-y-2.5 max-h-72 overflow-y-auto">
                {loyalty.referrals.map((ref) => (
                  <div
                    key={ref.id}
                    className="flex items-center justify-between rounded-xl border border-cb-grey/70 bg-cb-warm-white/40 px-3 py-2 text-xs"
                  >
                    <span>
                      Invited {ref.masked_referee} ({ref.status})
                    </span>
                    <span className="font-bold text-cb-teal">
                      {ref.status === "rewarded"
                        ? `+${ref.referrer_points} pts`
                        : "Pending 1st order"}
                    </span>
                  </div>
                ))}
                {loyalty.transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between rounded-xl border border-cb-grey/70 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-medium text-cb-navy">
                        {tx.description}
                      </p>
                      <p className="text-[10px] text-cb-navy/55">
                        {new Date(tx.created_at).toLocaleString("en-IN", {
                          dateStyle: "short",
                          timeStyle: "short",
                        })}
                      </p>
                    </div>
                    <span
                      className={`font-bold ${
                        tx.points >= 0 ? "text-cb-teal" : "text-red-600"
                      }`}
                    >
                      {tx.points >= 0 ? `+${tx.points}` : tx.points} pts
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      ) : null}
    </div>
  );
}
