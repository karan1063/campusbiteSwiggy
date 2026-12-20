"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { StudentHeader } from "@/features/student/components/StudentHeader";
import type { GroupOrderStatus, MenuItemRow, PaymentMethod } from "@/types/database";

export interface GroupDetailData {
  id: string;
  group_name: string;
  invite_code: string;
  status: GroupOrderStatus;
  join_deadline: string;
  max_participants: number;
  subtotal_amount: number;
  discount_amount: number;
  total_amount: number;
  applied_discount_label: string | null;
  consolidated_order_id: string | null;
  pickup_code: string | null;
  rejection_reason: string | null;
  created_at: string;
  my_role: "leader" | "member";
  my_payment_status: "unpaid" | "paid";
  my_payable_amount: number;
  restaurant: {
    id: string;
    name: string;
    cuisine: string;
    address: string;
    image_url: string | null;
    is_active: boolean;
  };
  pickup_slot: {
    id: string;
    pickup_date: string;
    start_time: string;
    end_time: string;
  };
  discount_rules: {
    id: string;
    rule_name: string;
    min_meals: number;
    discount_percent: number;
  }[];
  participants: {
    student_id: string;
    full_name: string;
    role: "leader" | "member";
    payment_status: "unpaid" | "paid";
    payable_amount: number;
  }[];
  cart_items: {
    id: string;
    student_id: string;
    student_name: string;
    menu_item_id: string;
    item_name: string;
    category: string;
    image_url: string | null;
    is_available: boolean;
    quantity: number;
    unit_price: number;
    subtotal: number;
  }[];
}

interface GroupDetailClientProps {
  studentId: string;
  fullName: string;
  email: string;
  initialDetail: GroupDetailData;
  menuItems: MenuItemRow[];
}

const LIFECYCLE_STEPS: { key: GroupOrderStatus; label: string }[] = [
  { key: "open", label: "Open" },
  { key: "closing", label: "Closing" },
  { key: "locked", label: "Locked" },
  { key: "submitted", label: "Submitted" },
  { key: "preparing", label: "Preparing" },
  { key: "ready_for_pickup", label: "Ready for Pickup" },
  { key: "completed", label: "Completed" },
];

export function GroupDetailClient({
  studentId,
  fullName,
  email,
  initialDetail,
  menuItems,
}: GroupDetailClientProps) {
  const [detail, setDetail] = useState<GroupDetailData>(initialDetail);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("upi_simulated");
  const [searchTerm, setSearchTerm] = useState("");
  const [copied, setCopied] = useState(false);

  const refreshDetail = useCallback(async () => {
    const res = await fetch(`/api/groups/${detail.id}`, { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as { detail?: GroupDetailData };
      if (json.detail) {
        setDetail(json.detail);
      }
    }
  }, [detail.id]);

  const isLeader = detail.my_role === "leader";
  const canEditCart =
    detail.status === "open" || detail.status === "closing";

  const myItems = detail.cart_items.filter(
    (item) => item.student_id === studentId
  );
  const myQtyMap = new Map<string, number>();
  for (const item of myItems) {
    myQtyMap.set(item.menu_item_id, item.quantity);
  }
  const mySubtotal = myItems.reduce(
    (sum, item) => sum + Number(item.subtotal),
    0
  );

  const totalMeals = detail.cart_items.reduce(
    (sum, item) => sum + item.quantity,
    0
  );

  // Discount tier progress
  const sortedRules = [...detail.discount_rules].sort(
    (a, b) => a.min_meals - b.min_meals
  );
  const nextRule = sortedRules.find((r) => totalMeals < r.min_meals) ?? null;

  const activeStepIndex = LIFECYCLE_STEPS.findIndex(
    (s) => s.key === detail.status
  );

  // Check if all participants with items have paid
  const participantsWithItems = new Set(
    detail.cart_items.map((c) => c.student_id)
  );
  const unpaidContributors = detail.participants.filter(
    (p) => participantsWithItems.has(p.student_id) && p.payment_status !== "paid"
  );

  async function handleCopyInvite() {
    const url = `${window.location.origin}/student/groups/join?code=${encodeURIComponent(detail.invite_code)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNotice(`Share this code: ${detail.invite_code}`);
    }
  }

  async function handleCartUpdate(menuItemId: string, quantity: number) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/groups/${detail.id}/cart`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ menuItemId, quantity }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Could not update cart.");
        return;
      }
      await refreshDetail();
    } catch {
      setError("Network error while updating cart.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLeaderState(nextState: "closing" | "locked" | "cancelled") {
    if (
      nextState === "cancelled" &&
      !window.confirm("Cancel this group order for all participants?")
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/groups/${detail.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nextState }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Could not update group status.");
        return;
      }
      setNotice(`Group status updated to ${nextState}.`);
      await refreshDetail();
    } catch {
      setError("Network error while updating group status.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePayShare() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/groups/${detail.id}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentMethod }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Simulated payment failed.");
        return;
      }
      setNotice("Your simulated share payment is marked Paid (Demo).");
      await refreshDetail();
    } catch {
      setError("Network error during simulated payment.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckout() {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const idempotencyKey = `grp-${detail.id}-${Date.now()}`;
      const res = await fetch(`/api/groups/${detail.id}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idempotencyKey }),
      });
      const json = (await res.json()) as {
        checkout?: { pickup_code?: string };
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Group checkout failed.");
        return;
      }
      setNotice(
        `Consolidated order submitted! Pickup Code: ${json.checkout?.pickup_code ?? "Generated"}`
      );
      await refreshDetail();
    } catch {
      setError("Network error during group checkout.");
    } finally {
      setBusy(false);
    }
  }

  const filteredMenu = menuItems.filter((item) => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      item.name.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-cb-warm-white">
      <StudentHeader studentId={studentId} fullName={fullName} email={email} />

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/student/groups"
              className="text-xs font-semibold text-cb-orange hover:underline"
            >
              ← Back to My Groups
            </Link>
            <h1 className="mt-1 text-2xl font-bold text-cb-navy">
              {detail.group_name}
            </h1>
            <p className="text-xs text-cb-navy/75">
              {detail.restaurant.name} · Pickup:{" "}
              <span className="font-semibold text-cb-navy">
                {detail.pickup_slot.pickup_date}{" "}
                {detail.pickup_slot.start_time.slice(0, 5)}–
                {detail.pickup_slot.end_time.slice(0, 5)}
              </span>{" "}
              · Invite Code:{" "}
              <span className="font-mono font-bold text-cb-orange">
                {detail.invite_code}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyInvite}
              className="rounded-lg border border-cb-navy bg-cb-white px-3 py-2 text-xs font-semibold text-cb-navy hover:bg-cb-navy hover:text-cb-white"
            >
              {copied ? "Invite Link Copied!" : "Copy Invite Link"}
            </button>
            <button
              type="button"
              onClick={() => void refreshDetail()}
              className="rounded-lg border border-cb-grey bg-cb-white px-3 py-2 text-xs font-semibold text-cb-navy hover:border-cb-orange"
            >
              Refresh
            </button>
          </div>
        </div>

        {/* Lifecycle Timeline */}
        {detail.status === "cancelled" ? (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <p className="font-bold">Group Order Cancelled</p>
            {detail.rejection_reason ? (
              <p className="mt-1 text-xs">Reason: {detail.rejection_reason}</p>
            ) : null}
          </div>
        ) : (
          <div className="mt-4 rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {LIFECYCLE_STEPS.map((step, idx) => {
                const done = idx <= activeStepIndex;
                return (
                  <div
                    key={step.key}
                    className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                      done
                        ? "bg-cb-teal text-cb-white"
                        : "bg-cb-grey/60 text-cb-navy/60"
                    }`}
                  >
                    <span>{idx + 1}.</span>
                    <span>{step.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Pickup Code Banner once submitted */}
        {detail.consolidated_order_id && detail.pickup_code ? (
          <div className="mt-4 rounded-2xl border-2 border-cb-teal bg-cb-teal/10 p-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-cb-teal">
                  Consolidated Restaurant Order Submitted
                </p>
                <p className="mt-1 text-sm text-cb-navy">
                  Collect the group order from the CampusBite pickup hub using the code below.
                </p>
                <Link
                  href={`/student/orders/${detail.consolidated_order_id}`}
                  className="mt-2 inline-block text-xs font-semibold text-cb-orange underline"
                >
                  View Consolidated Order Tracking →
                </Link>
              </div>
              <div className="rounded-xl bg-cb-navy px-5 py-3 text-center text-cb-white">
                <span className="block text-[10px] uppercase tracking-wider text-cb-white/70">
                  Pickup Code
                </span>
                <span className="font-mono text-xl font-bold text-cb-orange">
                  {detail.pickup_code}
                </span>
              </div>
            </div>
          </div>
        ) : null}

        {error ? (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        ) : null}
        {notice ? (
          <div className="mt-4 rounded-xl border border-cb-teal/40 bg-cb-teal/10 px-4 py-3 text-sm text-cb-navy">
            {notice}
          </div>
        ) : null}

        {/* Bulk Discount Tier Progress */}
        {sortedRules.length > 0 ? (
          <div className="mt-4 rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-cb-navy">
                Bulk Order Discounts ({totalMeals} meals in group cart)
              </span>
              {detail.applied_discount_label ? (
                <span className="rounded-full bg-cb-teal/15 px-3 py-0.5 font-semibold text-cb-teal">
                  Applied: {detail.applied_discount_label} (-₹
                  {Number(detail.discount_amount).toFixed(2)})
                </span>
              ) : (
                <span className="text-cb-navy/70">No discount tier unlocked yet</span>
              )}
            </div>
            {nextRule ? (
              <div className="mt-2">
                <div className="h-2 w-full overflow-hidden rounded-full bg-cb-grey">
                  <div
                    className="h-full bg-cb-orange transition-all"
                    style={{
                      width: `${Math.min(100, Math.round((totalMeals / nextRule.min_meals) * 100))}%`,
                    }}
                  />
                </div>
                <p className="mt-1 text-[11px] text-cb-navy/75">
                  Add {nextRule.min_meals - totalMeals} more meal(s) to unlock{" "}
                  <strong>
                    {nextRule.rule_name} ({nextRule.discount_percent}% off)
                  </strong>
                  .
                </p>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          {/* Left 2 cols: Restaurant Menu */}
          <section className="lg:col-span-2">
            <div className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-cb-navy">
                    {detail.restaurant.name} Menu
                  </h2>
                  <p className="text-xs text-cb-navy/70">
                    {canEditCart
                      ? "Add items to your personal group cart."
                      : `Cart editing is disabled while group is ${detail.status}.`}
                  </p>
                </div>
                <input
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search dishes..."
                  className="rounded-lg border border-cb-grey px-3 py-1.5 text-xs text-cb-navy focus:border-cb-orange focus:outline-none"
                />
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {filteredMenu.map((item) => {
                  const qty = myQtyMap.get(item.id) ?? 0;
                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-cb-grey/80 p-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-bold text-cb-navy">
                          {item.name}
                        </p>
                        <p className="text-[11px] text-cb-navy/60">
                          {item.category}
                        </p>
                        <p className="mt-1 text-xs font-semibold text-cb-orange">
                          ₹{Number(item.price).toFixed(2)}
                        </p>
                      </div>

                      {!item.is_available ? (
                        <span className="rounded-md bg-cb-grey px-2 py-1 text-[11px] font-semibold text-cb-navy/60">
                          Sold Out
                        </span>
                      ) : canEditCart ? (
                        qty === 0 ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleCartUpdate(item.id, 1)}
                            className="rounded-lg bg-cb-orange px-3 py-1.5 text-xs font-semibold text-cb-white hover:bg-cb-orange/90 disabled:opacity-50"
                          >
                            + Add
                          </button>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void handleCartUpdate(item.id, qty - 1)
                              }
                              className="h-7 w-7 rounded-md border border-cb-grey text-xs font-bold text-cb-navy hover:border-cb-orange"
                            >
                              -
                            </button>
                            <span className="w-5 text-center text-xs font-bold text-cb-navy">
                              {qty}
                            </span>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void handleCartUpdate(item.id, qty + 1)
                              }
                              className="h-7 w-7 rounded-md bg-cb-orange text-xs font-bold text-cb-white hover:bg-cb-orange/90"
                            >
                              +
                            </button>
                          </div>
                        )
                      ) : (
                        <span className="text-xs font-semibold text-cb-navy/60">
                          {qty > 0 ? `Qty: ${qty}` : "Locked"}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Right col: Combined Cart, Payment & Leader Controls */}
          <aside className="space-y-5">
            {/* My Share & Simulated Payment */}
            <div className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-cb-navy">
                My Personal Cart ({myItems.length} items)
              </h2>
              {myItems.length === 0 ? (
                <p className="mt-2 text-xs text-cb-navy/65">
                  You haven&apos;t added any items yet.
                </p>
              ) : (
                <ul className="mt-3 space-y-2 text-xs">
                  {myItems.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between text-cb-navy"
                    >
                      <span>
                        {item.quantity}× {item.item_name}
                      </span>
                      <span className="font-semibold">
                        ₹{Number(item.subtotal).toFixed(2)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <div className="mt-3 border-t border-cb-grey pt-3 text-xs">
                <div className="flex justify-between text-cb-navy/75">
                  <span>My Raw Subtotal</span>
                  <span>₹{mySubtotal.toFixed(2)}</span>
                </div>
                <div className="mt-1 flex justify-between font-bold text-cb-navy">
                  <span>My Payable Share (after discount)</span>
                  <span>₹{Number(detail.my_payable_amount).toFixed(2)}</span>
                </div>
              </div>

              {detail.status === "locked" && myItems.length > 0 ? (
                <div className="mt-4 rounded-xl bg-cb-warm-white p-3">
                  <p className="text-xs font-bold text-cb-navy">
                    Simulated Payment (DEMO)
                  </p>
                  {detail.my_payment_status === "paid" ? (
                    <p className="mt-1 text-xs font-semibold text-cb-teal">
                      ✓ Your share is Paid (Demo)
                    </p>
                  ) : (
                    <>
                      <select
                        value={paymentMethod}
                        onChange={(e) =>
                          setPaymentMethod(e.target.value as PaymentMethod)
                        }
                        className="mt-2 w-full rounded-lg border border-cb-grey bg-cb-white px-2.5 py-1.5 text-xs text-cb-navy"
                      >
                        <option value="upi_simulated">UPI (Simulated)</option>
                        <option value="cash_on_pickup">
                          Cash at Pickup (Simulated)
                        </option>
                      </select>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handlePayShare()}
                        className="mt-2.5 w-full rounded-lg bg-cb-teal px-3 py-2 text-xs font-semibold text-cb-white hover:bg-cb-teal/90 disabled:opacity-50"
                      >
                        Pay My Share (₹{Number(detail.my_payable_amount).toFixed(2)})
                      </button>
                    </>
                  )}
                </div>
              ) : null}
            </div>

            {/* Combined Group Summary */}
            <div className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-cb-navy">
                Combined Group Summary
              </h2>
              <div className="mt-3 space-y-1.5 text-xs text-cb-navy">
                <div className="flex justify-between">
                  <span>Combined Subtotal</span>
                  <span>₹{Number(detail.subtotal_amount).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-cb-teal">
                  <span>Bulk Discount</span>
                  <span>-₹{Number(detail.discount_amount).toFixed(2)}</span>
                </div>
                <div className="flex justify-between border-t border-cb-grey pt-2 text-sm font-bold">
                  <span>Group Total</span>
                  <span>₹{Number(detail.total_amount).toFixed(2)}</span>
                </div>
              </div>

              <h3 className="mt-4 text-xs font-bold uppercase tracking-wide text-cb-navy/70">
                Participants ({detail.participants.length}/{detail.max_participants})
              </h3>
              <ul className="mt-2 space-y-1.5 text-xs">
                {detail.participants.map((p) => (
                  <li
                    key={p.student_id}
                    className="flex items-center justify-between rounded-lg bg-cb-warm-white px-2.5 py-1.5"
                  >
                    <span className="font-medium text-cb-navy">
                      {p.full_name}{" "}
                      {p.role === "leader" ? (
                        <span className="text-[10px] font-bold text-cb-orange">
                          (Leader)
                        </span>
                      ) : null}
                    </span>
                    <span className="text-[11px] font-semibold">
                      ₹{Number(p.payable_amount).toFixed(2)} ·{" "}
                      <span
                        className={
                          p.payment_status === "paid"
                            ? "text-cb-teal"
                            : "text-cb-navy/60"
                        }
                      >
                        {p.payment_status}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>

              {isLeader &&
              ["open", "closing", "locked"].includes(detail.status) ? (
                <div className="mt-4 space-y-2 border-t border-cb-grey pt-4">
                  <p className="text-xs font-bold text-cb-navy">
                    Group Leader Controls
                  </p>
                  {detail.status === "open" ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleLeaderState("closing")}
                      className="w-full rounded-lg border border-cb-orange px-3 py-2 text-xs font-semibold text-cb-orange hover:bg-cb-orange hover:text-cb-white"
                    >
                      Mark Group Closing
                    </button>
                  ) : null}

                  {detail.status === "open" || detail.status === "closing" ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleLeaderState("locked")}
                      className="w-full rounded-lg bg-cb-navy px-3 py-2 text-xs font-semibold text-cb-white hover:bg-cb-navy/90"
                    >
                      Lock Group for Payments
                    </button>
                  ) : null}

                  {detail.status === "locked" ? (
                    <button
                      type="button"
                      disabled={
                        busy ||
                        detail.cart_items.length === 0 ||
                        unpaidContributors.length > 0
                      }
                      onClick={() => void handleCheckout()}
                      className="w-full rounded-lg bg-cb-orange px-3 py-2.5 text-xs font-semibold text-cb-white hover:bg-cb-orange/90 disabled:opacity-50"
                    >
                      {unpaidContributors.length > 0
                        ? `Waiting on ${unpaidContributors.length} Unpaid Member(s)`
                        : "Submit Consolidated Group Order"}
                    </button>
                  ) : null}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleLeaderState("cancelled")}
                    className="w-full rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    Cancel Group
                  </button>
                </div>
              ) : null}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
