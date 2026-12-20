"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STYLES,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/features/orders/labels";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { OrderFulfilmentSection } from "@/features/orders/components/OrderFulfilmentSection";
import type { OrderStatus, StudentOrderDetail } from "@/types/database";

interface OrderDetailClientProps {
  orderId: string;
  justPlaced: boolean;
}

const TIMELINE_STAGES: Array<{
  status: OrderStatus;
  label: string;
  timestampKey:
    | "created_at"
    | "confirmed_at"
    | "preparing_at"
    | "ready_at"
    | "picked_up_at";
}> = [
  { status: "pending", label: "Order Placed", timestampKey: "created_at" },
  {
    status: "confirmed",
    label: "Restaurant Accepted",
    timestampKey: "confirmed_at",
  },
  { status: "preparing", label: "Preparing", timestampKey: "preparing_at" },
  {
    status: "ready_for_pickup",
    label: "Ready for Pickup",
    timestampKey: "ready_at",
  },
  { status: "picked_up", label: "Collected", timestampKey: "picked_up_at" },
];

const STATUS_INDEX: Record<OrderStatus, number> = {
  pending: 0,
  confirmed: 1,
  preparing: 2,
  ready_for_pickup: 3,
  picked_up: 4,
  cancelled: -1,
};

interface DeliveryTrackingSummary {
  fulfilment_type: string;
  delivery_address: string;
  delivery_status: string;
  otp: string | null;
}

export function OrderDetailClient({
  orderId,
  justPlaced,
}: OrderDetailClientProps) {
  const [order, setOrder] = useState<StudentOrderDetail | null>(null);
  const [deliveryTracking, setDeliveryTracking] =
    useState<DeliveryTrackingSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  const loadOrder = useCallback(async () => {
    try {
      const [res, trackRes] = await Promise.all([
        fetch(`/api/orders/${orderId}`, { cache: "no-store" }),
        fetch(`/api/orders/${orderId}/tracking`, { cache: "no-store" }),
      ]);
      const payload = (await res.json()) as {
        order?: StudentOrderDetail;
        error?: string;
      };
      if (!res.ok || !payload.order) {
        throw new Error(payload.error ?? "Order not found.");
      }
      setOrder(payload.order);
      if (trackRes.ok) {
        const trackPayload = (await trackRes.json()) as {
          deliveryTracking?: DeliveryTrackingSummary | null;
        };
        setDeliveryTracking(trackPayload.deliveryTracking ?? null);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load order.");
    }
  }, [orderId]);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      setIsLoading(true);
      await loadOrder();
      if (!cancelled) setIsLoading(false);
    }
    void init();

    // Polling fallback every 10 seconds for live status tracking
    const interval = setInterval(() => {
      void loadOrder();
    }, 10000);

    // Optional Supabase Realtime subscription on this order row
    let channel: ReturnType<
      ReturnType<typeof getSupabaseBrowserClient>["channel"]
    > | null = null;
    if (isSupabaseConfigured()) {
      try {
        const supabase = getSupabaseBrowserClient();
        channel = supabase
          .channel(`order-track-${orderId}`)
          .on(
            "postgres_changes",
            {
              event: "UPDATE",
              schema: "public",
              table: "orders",
              filter: `id=eq.${orderId}`,
            },
            () => {
              void loadOrder();
            }
          )
          .subscribe();
      } catch {
        // Fallback polling remains active
      }
    }

    return () => {
      cancelled = true;
      clearInterval(interval);
      if (channel && isSupabaseConfigured()) {
        try {
          void getSupabaseBrowserClient().removeChannel(channel);
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, [orderId, loadOrder]);

  async function handleConfirmCancel() {
    if (!order || isCancelling) return;
    setIsCancelling(true);
    setCancelError(null);
    try {
      const res = await fetch(`/api/orders/${order.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: cancelReason }),
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        setCancelError(payload.error ?? "Unable to cancel order.");
        setIsCancelling(false);
        return;
      }
      setCancelOpen(false);
      await loadOrder();
    } catch {
      setCancelError("Network error while cancelling order.");
    } finally {
      setIsCancelling(false);
    }
  }

  if (isLoading) {
    return (
      <div className="h-80 animate-pulse rounded-2xl border border-cb-grey bg-cb-white" />
    );
  }

  if (error || !order) {
    return (
      <div className="rounded-2xl border border-cb-grey bg-cb-white p-8 text-center">
        <p className="text-base font-bold text-cb-navy">
          {error ?? "Order not found"}
        </p>
        <Link
          href="/student/orders"
          className="mt-4 inline-block rounded-xl bg-cb-orange px-4 py-2 text-xs font-semibold text-cb-white"
        >
          Back to My Orders
        </Link>
      </div>
    );
  }

  const currentStageIdx = STATUS_INDEX[order.order_status];
  const canCancel =
    order.order_status === "pending" || order.order_status === "confirmed";
  const isDelivery = Boolean(deliveryTracking);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/student/orders"
          className="inline-block text-xs font-semibold text-cb-orange hover:underline"
        >
          &larr; Back to My Orders
        </Link>
        <button
          type="button"
          onClick={() => void loadOrder()}
          className="rounded-lg border border-cb-grey bg-cb-white px-3 py-1.5 text-xs font-semibold text-cb-navy hover:border-cb-orange"
        >
          Refresh Status
        </button>
      </div>

      {justPlaced ? (
        <div
          role="status"
          className="rounded-2xl border border-cb-teal bg-cb-teal/10 p-5"
        >
          <p className="text-base font-bold text-cb-teal">
            Your order has been placed successfully!
          </p>
          <p className="mt-1 text-xs text-cb-navy/80">
            {isDelivery
              ? "Track live delivery updates below. Your 6-digit Delivery OTP will appear here for partner verification at handover."
              : "Track live updates below and present your pickup code at the CampusBite pickup hub."}
          </p>
        </div>
      ) : null}

      {order.order_status === "ready_for_pickup" ? (
        <div
          role="status"
          className="rounded-2xl border-2 border-cb-teal bg-cb-teal/15 p-5 shadow-xs"
        >
          <p className="text-base font-bold text-cb-teal">
            {isDelivery
              ? "Your food is ready at the restaurant and awaiting delivery partner pickup."
              : "Your food is ready! Please collect your order from the CampusBite pickup hub."}
          </p>
          {isDelivery ? (
            <p className="mt-1 text-xs text-cb-navy/80">
              {deliveryTracking?.otp ? (
                <>
                  Share Delivery OTP{" "}
                  <span className="font-mono font-bold text-cb-navy">
                    {deliveryTracking.otp}
                  </span>{" "}
                  with your delivery partner upon arrival.
                </>
              ) : (
                "Your 6-digit Delivery OTP will be displayed once the partner picks up your order."
              )}
            </p>
          ) : (
            <p className="mt-1 text-xs text-cb-navy/80">
              Show pickup code{" "}
              <span className="font-mono font-bold text-cb-navy">
                {order.pickup_code}
              </span>{" "}
              at the hub counter during{" "}
              <span className="font-semibold">
                {order.start_time.slice(0, 5)}&ndash;{order.end_time.slice(0, 5)}
              </span>
              .
            </p>
          )}
        </div>
      ) : null}

      <section className="rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-cb-grey pb-5">
          <div>
            <p className="text-xs font-medium text-cb-navy/60">
              Order ID: <span className="font-mono">{order.id}</span>
            </p>
            <h1 className="mt-1 text-2xl font-bold text-cb-navy">
              {order.restaurant_name}
            </h1>
            <span
              className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-semibold ${
                ORDER_STATUS_STYLES[order.order_status]
              }`}
            >
              Status: {ORDER_STATUS_LABELS[order.order_status]}
            </span>
          </div>

          {isDelivery ? (
            <div className="rounded-2xl border border-cb-teal/40 bg-cb-teal/10 px-5 py-3 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-cb-navy/65">
                Delivery OTP
              </p>
              <p className="mt-0.5 font-mono text-2xl font-bold tracking-wider text-cb-teal">
                {deliveryTracking?.otp ?? "Pending"}
              </p>
              <p className="mt-0.5 text-[10px] text-cb-navy/65">
                {deliveryTracking?.otp
                  ? "Share with delivery partner"
                  : "Generated at dispatch"}
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-cb-orange/40 bg-cb-warm-white px-5 py-3 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-cb-navy/65">
                Unique Pickup Code
              </p>
              <p className="mt-0.5 font-mono text-2xl font-bold tracking-wider text-cb-orange">
                {order.pickup_code}
              </p>
            </div>
          )}
        </div>

        {/* Order Progress Timeline */}
        <div className="mt-6">
          <h2 className="text-sm font-bold uppercase tracking-wide text-cb-navy/75">
            Order Progress Timeline
          </h2>

          {order.order_status === "cancelled" ? (
            <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-4">
              <p className="text-sm font-bold text-red-700">Order Cancelled</p>
              {order.cancelled_at ? (
                <p className="mt-1 text-xs text-red-700/80">
                  Cancelled on{" "}
                  {new Date(order.cancelled_at).toLocaleString("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </p>
              ) : null}
              {order.cancellation_reason ? (
                <p className="mt-1 text-xs text-red-700">
                  Reason: {order.cancellation_reason}
                </p>
              ) : null}
            </div>
          ) : (
            <ol className="mt-4 grid gap-3 sm:grid-cols-5">
              {TIMELINE_STAGES.map((stage, idx) => {
                const completed = idx <= currentStageIdx;
                const isCurrent = idx === currentStageIdx;
                const ts = order[stage.timestampKey];
                return (
                  <li
                    key={stage.status}
                    className={`rounded-xl border p-3 ${
                      isCurrent
                        ? "border-cb-orange bg-cb-orange/10"
                        : completed
                        ? "border-cb-teal/40 bg-cb-teal/10"
                        : "border-cb-grey bg-cb-warm-white/40 opacity-70"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                          isCurrent
                            ? "bg-cb-orange text-cb-white"
                            : completed
                            ? "bg-cb-teal text-cb-white"
                            : "bg-cb-grey text-cb-navy/70"
                        }`}
                      >
                        {completed ? "✓" : idx + 1}
                      </span>
                      <span className="text-xs font-bold text-cb-navy">
                        {stage.label}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[11px] text-cb-navy/65">
                      {ts
                        ? new Date(ts).toLocaleString("en-IN", {
                            dateStyle: "short",
                            timeStyle: "short",
                          })
                        : completed
                        ? "Completed"
                        : "Pending"}
                    </p>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        <div className="mt-6">
          <OrderFulfilmentSection orderId={order.id} />
        </div>

        {/* Pickup Information */}
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl bg-cb-warm-white/60 p-3.5">
            <p className="text-xs font-medium text-cb-navy/60">
              Pickup Date &amp; Time Slot
            </p>
            <p className="mt-1 text-sm font-bold text-cb-navy">
              {order.pickup_date}
            </p>
            <p className="text-xs text-cb-navy/75">
              {order.start_time.slice(0, 5)} &ndash;{" "}
              {order.end_time.slice(0, 5)}
            </p>
          </div>

          <div className="rounded-xl bg-cb-warm-white/60 p-3.5">
            <p className="text-xs font-medium text-cb-navy/60">
              {isDelivery ? "Delivery Address" : "Campus Pickup Hub Location"}
            </p>
            <p className="mt-1 text-sm font-bold text-cb-navy">
              {isDelivery
                ? deliveryTracking?.delivery_address || "Campus Delivery"
                : "CampusBite Central Pickup Hub"}
            </p>
            <p className="text-xs text-cb-navy/75">
              {isDelivery
                ? deliveryTracking?.otp
                  ? `Delivery OTP: ${deliveryTracking.otp}`
                  : "OTP will be shown once partner is assigned"
                : `Present code ${order.pickup_code} at the student counter`}
            </p>
          </div>

          <div className="rounded-xl bg-cb-warm-white/60 p-3.5">
            <p className="text-xs font-medium text-cb-navy/60">Payment</p>
            <p className="mt-1 text-sm font-bold text-cb-navy">
              {PAYMENT_METHOD_LABELS[order.payment_method] ??
                order.payment_method}
            </p>
            <p className="text-xs text-cb-navy/75">
              {PAYMENT_STATUS_LABELS[order.payment_status] ??
                order.payment_status}
            </p>
          </div>
        </div>

        {/* Ordered Items */}
        <div className="mt-6">
          <h2 className="text-base font-bold text-cb-navy">Ordered Items</h2>
          <ul className="mt-3 divide-y divide-cb-grey/70 text-sm">
            {order.items.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between py-2.5"
              >
                <span className="text-cb-navy/85">
                  {item.quantity}&times; {item.item_name}{" "}
                  <span className="text-xs text-cb-navy/55">
                    (&#8377;{Number(item.unit_price).toFixed(2)} each)
                  </span>
                </span>
                <span className="font-semibold text-cb-navy">
                  &#8377;{Number(item.subtotal).toFixed(2)}
                </span>
              </li>
            ))}
          </ul>

          <div className="mt-4 flex items-center justify-between border-t border-cb-grey pt-3 text-base">
            <span className="font-bold text-cb-navy">Total Amount</span>
            <span className="font-bold text-cb-navy">
              &#8377;{Number(order.total_amount).toFixed(2)}
            </span>
          </div>
        </div>

        {/* Student Cancellation (only before preparation starts) */}
        <div className="mt-6 border-t border-cb-grey pt-4">
          {canCancel ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-cb-navy/70">
                You can cancel this order before the restaurant begins
                preparing it.
              </p>
              <button
                type="button"
                onClick={() => setCancelOpen(true)}
                className="rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                Cancel Order
              </button>
            </div>
          ) : order.order_status !== "cancelled" &&
            order.order_status !== "picked_up" ? (
            <p className="text-xs text-cb-navy/60">
              Cancellation is no longer available once the restaurant has
              started preparing your order.
            </p>
          ) : null}
        </div>
      </section>

      {cancelOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-order-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-cb-navy/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-xl">
            <h3
              id="cancel-order-title"
              className="text-lg font-bold text-cb-navy"
            >
              Cancel Order {order.pickup_code}?
            </h3>
            <p className="mt-1.5 text-xs text-cb-navy/70">
              Your pickup slot booking will be released immediately.
            </p>

            <label
              htmlFor="cancel-reason"
              className="mt-4 block text-xs font-semibold text-cb-navy"
            >
              Reason (optional)
            </label>
            <input
              id="cancel-reason"
              type="text"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="e.g., Schedule changed"
              className="mt-1 w-full rounded-xl border border-cb-grey px-3 py-2 text-sm text-cb-navy outline-none focus:border-cb-orange"
            />

            {cancelError ? (
              <p className="mt-3 text-xs font-medium text-red-600">
                {cancelError}
              </p>
            ) : null}

            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setCancelOpen(false)}
                disabled={isCancelling}
                className="rounded-xl border border-cb-grey bg-cb-white px-4 py-2 text-xs font-semibold text-cb-navy"
              >
                Keep Order
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmCancel()}
                disabled={isCancelling}
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {isCancelling ? "Cancelling..." : "Confirm Cancel"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
