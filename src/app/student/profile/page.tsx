import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";
import type { StudentFoodPreferences } from "@/types/recommendations";

export const instant = false;

export default async function StudentProfilePage() {
  const session = await requireRole("student");
  const supabase = createSupabasePublicServerClient();

  const [prefsRes, loyaltyRes] = await Promise.all([
    supabase.rpc("get_student_food_preferences", {
      p_student_id: session.userId,
    }),
    supabase.rpc("get_student_loyalty_and_referrals", {
      p_student_id: session.userId,
    }),
  ]);

  const prefs = prefsRes.data as StudentFoodPreferences | null;
  const loyalty = loyaltyRes.data as {
    account?: { available_points?: number };
    referral_code?: string;
  } | null;

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/student"
          className="text-xs font-semibold text-cb-orange hover:underline"
        >
          &larr; Back to Home
        </Link>
        <h1 className="mt-1 text-2xl font-bold text-cb-navy">My Profile</h1>
        <p className="text-xs text-cb-muted">
          Manage your student account, food preferences, and CampusBite rewards.
        </p>
      </div>

      <section className="rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-cb-warm-white text-2xl font-extrabold text-cb-orange">
            {session.fullName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <span className="inline-block rounded-full bg-cb-teal/10 px-2.5 py-0.5 text-[11px] font-bold uppercase text-cb-teal">
              {session.role}
            </span>
            <h2 className="mt-1 text-lg font-bold text-cb-navy">
              {session.fullName}
            </h2>
            <p className="text-xs text-cb-muted">{session.email}</p>
          </div>
          <div className="rounded-xl border border-cb-grey bg-cb-warm-white px-4 py-2.5 text-center">
            <p className="text-[11px] font-semibold text-cb-muted">
              Reward Points
            </p>
            <p className="text-lg font-bold text-cb-orange">
              {loyalty?.account?.available_points ?? 0} pts
            </p>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Link
          href="/student/preferences"
          className="rounded-2xl border border-cb-grey bg-cb-white p-5 transition-colors hover:border-cb-orange"
        >
          <p className="text-xs font-bold uppercase text-cb-orange">
            Food Preferences
          </p>
          <p className="mt-1.5 text-sm font-bold text-cb-navy">
            {prefs?.is_configured
              ? `${prefs.dietary_preference.replaceAll("_", " ")} · ${prefs.spice_preference} spice`
              : "Not configured yet"}
          </p>
          <p className="mt-1 text-xs text-cb-muted">
            {prefs?.max_budget_inr
              ? `Max budget: ₹${Number(prefs.max_budget_inr).toFixed(0)}`
              : "Set diet, cuisines & budget →"}
          </p>
        </Link>

        <Link
          href="/student/rewards"
          className="rounded-2xl border border-cb-grey bg-cb-white p-5 transition-colors hover:border-cb-orange"
        >
          <p className="text-xs font-bold uppercase text-cb-teal">
            Referral &amp; Coupons
          </p>
          <p className="mt-1.5 font-mono text-sm font-bold text-cb-navy">
            {loyalty?.referral_code ?? "View Referral Code"}
          </p>
          <p className="mt-1 text-xs text-cb-muted">
            View eligible offers &amp; points ledger &rarr;
          </p>
        </Link>

        <Link
          href="/student/orders"
          className="rounded-2xl border border-cb-grey bg-cb-white p-5 transition-colors hover:border-cb-orange"
        >
          <p className="text-xs font-bold uppercase text-cb-navy">
            Orders &amp; Passes
          </p>
          <p className="mt-1.5 text-sm font-bold text-cb-navy">
            Order History &amp; Tracking
          </p>
          <p className="mt-1 text-xs text-cb-muted">
            Track live orders, QR passes &amp; OTPs &rarr;
          </p>
        </Link>
      </section>
    </div>
  );
}
