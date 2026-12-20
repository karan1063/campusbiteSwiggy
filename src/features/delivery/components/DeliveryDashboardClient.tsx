"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export interface DeliveryOrderItem {
  delivery_id: string;
  order_id: string;
  pickup_code: string;
  delivery_status: string;
  restaurant_name: string;
  restaurant_address: string;
  student_name: string;
  delivery_address: string;
  total_amount: number;
  updated_at: string;
  otp_expires_at: string | null;
}

interface DeliveryDashboardClientProps {
  partnerName: string;
  partnerEmail: string;
  suspended: boolean;
  initialOrders: DeliveryOrderItem[];
  initialError: string | null;
}

const NEXT_STEP: Record<string, { nextStatus: string; label: string } | null> = {
  order_confirmed: { nextStatus: "partner_accepted", label: "Accept Delivery" },
  restaurant_preparing: {
    nextStatus: "partner_accepted",
    label: "Accept Delivery",
  },
  ready_for_pickup: {
    nextStatus: "partner_accepted",
    label: "Accept Delivery",
  },
  partner_assigned: {
    nextStatus: "partner_accepted",
    label: "Accept Delivery",
  },
  partner_accepted: {
    nextStatus: "reached_restaurant",
    label: "Reached Restaurant",
  },
  reached_restaurant: {
    nextStatus: "order_picked_up",
    label: "Picked Up",
  },
  order_picked_up: {
    nextStatus: "on_the_way",
    label: "Start Delivery",
  },
  on_the_way: {
    nextStatus: "arrived_at_destination",
    label: "Arrived at Destination",
  },
};

export function DeliveryDashboardClient({
  partnerName,
  partnerEmail,
  suspended,
  initialOrders,
  initialError,
}: DeliveryDashboardClientProps) {
  const router = useRouter();
  const [orders, setOrders] = useState<DeliveryOrderItem[]>(initialOrders);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(null);

  async function refreshOrders() {
    const res = await fetch("/api/delivery/orders", { cache: "no-store" });
    if (res.ok) {
      const json = (await res.json()) as { orders?: DeliveryOrderItem[] };
      if (Array.isArray(json.orders)) setOrders(json.orders);
    }
  }

  async function handleNextStep(
    orderId: string,
    nextStatus: string,
    reason?: string
  ) {
    setBusyId(orderId);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/delivery/orders/${orderId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nextStatus, reason }),
      });
      const json = (await res.json()) as {
        delivery?: { otp_generated?: boolean };
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Failed to update delivery status.");
        return;
      }
      setNotice(
        json.delivery?.otp_generated
          ? "Arrived at destination! A 6-digit OTP has been sent to the student."
          : `Delivery status updated to ${nextStatus.replaceAll("_", " ")}.`
      );
      await refreshOrders();
    } catch {
      setError("Network error while updating delivery status.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleVerifyOtp(orderId: string) {
    const otp = (otpInputs[orderId] ?? "").trim();
    if (!/^\d{6}$/.test(otp)) {
      setError("Enter the 6-digit OTP provided by the student.");
      return;
    }
    setBusyId(orderId);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/delivery/orders/${orderId}/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ otp }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "OTP verification failed.");
        return;
      }
      setNotice("Delivered — OTP Verified! Order completed.");
      await refreshOrders();
    } catch {
      setError("Network error while verifying OTP.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-cb-warm-white px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs">
          <div>
            <span className="rounded-full bg-cb-teal/15 px-2.5 py-0.5 text-[11px] font-semibold text-cb-teal">
              Delivery Partner Dashboard
            </span>
            <h1 className="mt-1.5 text-xl font-bold text-cb-navy">
              {partnerName}
            </h1>
            <p className="text-xs text-cb-navy/65">{partnerEmail}</p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void refreshOrders()}
              className="rounded-xl border border-cb-grey px-3.5 py-2 text-xs font-semibold text-cb-navy hover:border-cb-orange"
            >
              Refresh
            </button>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="rounded-xl bg-cb-navy px-4 py-2 text-xs font-semibold text-cb-white"
            >
              Logout
            </button>
          </div>
        </header>

        {suspended ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700">
            <p className="font-bold">Delivery Partner Account Suspended</p>
            <p className="mt-1 text-xs">
              This account is suspended or inactive and cannot view or update delivery assignments.
            </p>
          </div>
        ) : null}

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

        {!suspended ? (
          <section className="space-y-4">
            <h2 className="text-lg font-bold text-cb-navy">
              Assigned Delivery Orders ({orders.length})
            </h2>

            {orders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-cb-grey bg-cb-white p-8 text-center text-sm text-cb-navy/70">
                No delivery orders assigned yet.
              </div>
            ) : (
              orders.map((ord) => {
                const next = NEXT_STEP[ord.delivery_status] ?? null;
                const busy = busyId === ord.order_id;
                return (
                  <div
                    key={ord.delivery_id}
                    className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-bold text-cb-orange">
                          {ord.pickup_code}
                        </span>
                        <h3 className="text-base font-bold text-cb-navy">
                          {ord.restaurant_name} → {ord.student_name}
                        </h3>
                        <p className="mt-0.5 text-xs text-cb-navy/70">
                          Pickup: {ord.restaurant_address}
                        </p>
                        <p className="text-xs text-cb-navy/85">
                          Drop: <strong>{ord.delivery_address}</strong>
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-[11px] font-semibold uppercase ${
                          ord.delivery_status === "partner_assigned"
                            ? "bg-amber-100 text-amber-800"
                            : ord.delivery_status === "partner_rejected"
                            ? "bg-red-100 text-red-700"
                            : "bg-cb-navy text-cb-white"
                        }`}
                      >
                        {ord.delivery_status === "partner_assigned"
                          ? "Pending Acceptance"
                          : ord.delivery_status.replaceAll("_", " ")}
                      </span>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      {ord.delivery_status === "partner_assigned" ? (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void handleNextStep(ord.order_id, "partner_accepted")
                            }
                            className="rounded-xl bg-cb-teal px-4 py-2 text-xs font-semibold text-cb-white hover:bg-cb-teal/90 disabled:opacity-50"
                          >
                            {busy ? "Processing..." : "Accept Delivery"}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              const r = window.prompt(
                                "Optional rejection reason (e.g. Unavailable):"
                              );
                              if (r === null) return;
                              void handleNextStep(
                                ord.order_id,
                                "partner_rejected",
                                r
                              );
                            }}
                            className="rounded-xl border border-red-200 px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            Reject Delivery
                          </button>
                        </>
                      ) : next ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void handleNextStep(ord.order_id, next.nextStatus)
                          }
                          className="rounded-xl bg-cb-orange px-4 py-2 text-xs font-semibold text-cb-white hover:bg-cb-orange/90 disabled:opacity-50"
                        >
                          {busy ? "Updating..." : next.label}
                        </button>
                      ) : null}

                      {ord.delivery_status === "arrived_at_destination" ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            maxLength={6}
                            value={otpInputs[ord.order_id] ?? ""}
                            onChange={(e) =>
                              setOtpInputs((prev) => ({
                                ...prev,
                                [ord.order_id]: e.target.value,
                              }))
                            }
                            placeholder="6-digit OTP"
                            className="w-32 rounded-xl border border-cb-grey px-3 py-2 font-mono text-xs text-cb-navy"
                          />
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleVerifyOtp(ord.order_id)}
                            className="rounded-xl bg-cb-teal px-4 py-2 text-xs font-semibold text-cb-white hover:bg-cb-teal/90 disabled:opacity-50"
                          >
                            Verify Delivery OTP
                          </button>
                        </div>
                      ) : null}

                      {ord.delivery_status === "delivered_otp_verified" ? (
                        <span className="text-xs font-bold text-cb-teal">
                          ✓ Delivered — OTP Verified
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </section>
        ) : null}
      </div>
    </div>
  );
}
