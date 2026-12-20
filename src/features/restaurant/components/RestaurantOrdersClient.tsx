"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_STYLES,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from "@/features/orders/labels";
import type { OrderStatus, RestaurantOrderItem } from "@/types/database";

interface RestaurantOrdersClientProps {
  initialOrders: RestaurantOrderItem[];
  initialError: string | null;
}

type StatusFilter =
  | "all"
  | "pending"
  | "confirmed"
  | "preparing"
  | "ready_for_pickup"
  | "picked_up"
  | "cancelled";

type ScheduleFilter = "all" | "today" | "preorders";

export function RestaurantOrdersClient({
  initialOrders,
  initialError,
}: RestaurantOrdersClientProps) {
  const [orders, setOrders] = useState<RestaurantOrderItem[]>(initialOrders);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [scheduleFilter, setScheduleFilter] = useState<ScheduleFilter>("all");
  const [dateFilter, setDateFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [error, setError] = useState<string | null>(initialError);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [verifyToken, setVerifyToken] = useState("");
  const [verifyingPickup, setVerifyingPickup] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraStatus, setCameraStatus] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  async function submitPickupVerification(
    tokenOrRef: string,
    verificationMethod: "qr_scan" | "manual_code"
  ) {
    setVerifyingPickup(true);
    setActionError(null);
    setActionNotice(null);
    try {
      const res = await fetch("/api/restaurant/pickup/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tokenOrRef: tokenOrRef.trim(),
          verificationMethod,
        }),
      });
      const json = (await res.json()) as {
        result?: { pickup_ref: string; verification_method?: string };
        error?: string;
      };
      if (!res.ok || !json.result) {
        setActionError(json.error ?? "Could not verify pickup pass.");
      } else {
        setActionNotice(
          `Pickup Done (${json.result.verification_method ?? verificationMethod})! Pass ${json.result.pickup_ref} verified & synced with Admin.`
        );
        setVerifyToken("");
        await refreshOrders();
      }
    } catch {
      setActionError("Network error while verifying pickup pass.");
    } finally {
      setVerifyingPickup(false);
    }
  }

  function stopQrCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  }

  async function startQrCamera() {
    setCameraStatus(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraStatus(
        "Camera API unavailable in this browser. Use the manual Pickup ID input below."
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraOpen(true);

      type BarcodeDetectorCtor = new (opts: { formats: string[] }) => {
        detect: (src: HTMLVideoElement) => Promise<{ rawValue: string }[]>;
      };
      const BD = (
        window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }
      ).BarcodeDetector;
      if (!BD) {
        setCameraStatus(
          "Camera active, but BarcodeDetector is unavailable here. Enter PKP-XXXXXX manually."
        );
        return;
      }
      const detector = new BD({ formats: ["qr_code"] });
      const tick = async () => {
        if (!streamRef.current || !videoRef.current) return;
        try {
          const found = await detector.detect(videoRef.current);
          if (found.length > 0 && found[0].rawValue) {
            stopQrCamera();
            await submitPickupVerification(found[0].rawValue, "qr_scan");
            return;
          }
        } catch {
          // keep scanning
        }
        if (streamRef.current) requestAnimationFrame(() => void tick());
      };
      requestAnimationFrame(() => void tick());
    } catch {
      setCameraStatus(
        "Camera permission denied or no camera found. Use manual Pickup ID entry below."
      );
    }
  }

  const [selectedOrder, setSelectedOrder] =
    useState<RestaurantOrderItem | null>(null);
  const [rejectTarget, setRejectTarget] =
    useState<RestaurantOrderItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const refreshOrders = useCallback(async () => {
    try {
      const res = await fetch("/api/restaurant/orders", { cache: "no-store" });
      const payload = (await res.json()) as {
        orders?: RestaurantOrderItem[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(payload.error ?? "Failed to load orders.");
      }
      const next = payload.orders ?? [];
      setOrders(next);
      setSelectedOrder((prev) =>
        prev ? next.find((o) => o.id === prev.id) ?? null : null
      );
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load orders.");
    }
  }, [setSelectedOrder]);

  useEffect(() => {
    const interval = setInterval(() => {
      void refreshOrders();
    }, 15000);
    return () => clearInterval(interval);
  }, [refreshOrders]);

  async function updateStatus(
    orderId: string,
    nextStatus: "confirmed" | "preparing" | "ready_for_pickup" | "cancelled",
    reason?: string
  ) {
    if (busyOrderId) return;
    setBusyOrderId(orderId);
    setActionError(null);
    try {
      const res = await fetch(`/api/restaurant/orders/${orderId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nextStatus, reason }),
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        setActionError(payload.error ?? "Unable to update order status.");
        return;
      }
      if (nextStatus === "cancelled") {
        setRejectTarget(null);
        setRejectReason("");
      }
      await refreshOrders();
    } catch {
      setActionError("Network error while updating order status.");
    } finally {
      setBusyOrderId(null);
    }
  }

  const todayIso = new Date().toISOString().slice(0, 10);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesStatus =
        statusFilter === "all" || order.order_status === statusFilter;

      const isPreOrder = order.pickup_date > order.created_at.slice(0, 10);
      const matchesSchedule =
        scheduleFilter === "all"
          ? true
          : scheduleFilter === "preorders"
          ? isPreOrder || order.pickup_date > todayIso
          : order.pickup_date === todayIso;

      const matchesDate = !dateFilter || order.pickup_date === dateFilter;

      const matchesSearch =
        !q ||
        order.id.toLowerCase().includes(q) ||
        order.pickup_code.toLowerCase().includes(q) ||
        order.student_name.toLowerCase().includes(q);

      return matchesStatus && matchesSchedule && matchesDate && matchesSearch;
    });
  }, [orders, statusFilter, scheduleFilter, dateFilter, searchQuery, todayIso]);

  const statusTabs: Array<{ key: StatusFilter; label: string }> = [
    { key: "all", label: "All" },
    { key: "pending", label: "Pending" },
    { key: "confirmed", label: "Accepted" },
    { key: "preparing", label: "Preparing" },
    { key: "ready_for_pickup", label: "Ready for Pickup" },
    { key: "picked_up", label: "Completed" },
    { key: "cancelled", label: "Rejected / Cancelled" },
  ];

  function renderActionButtons(order: RestaurantOrderItem) {
    const busy = busyOrderId === order.id;
    const s: OrderStatus = order.order_status;

    return (
      <div className="flex flex-wrap items-center gap-2">
        {s === "pending" ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => void updateStatus(order.id, "confirmed")}
              className="rounded-xl bg-cb-teal px-3.5 py-1.5 text-xs font-semibold text-cb-white hover:bg-cb-teal/90 disabled:opacity-50"
            >
              {busy ? "Updating..." : "Accept Order"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setRejectTarget(order);
                setRejectReason("");
                setActionError(null);
              }}
              className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
            >
              Reject Order
            </button>
          </>
        ) : null}

        {s === "confirmed" ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => void updateStatus(order.id, "preparing")}
              className="rounded-xl bg-cb-orange px-3.5 py-1.5 text-xs font-semibold text-cb-white hover:bg-cb-orange/90 disabled:opacity-50"
            >
              {busy ? "Updating..." : "Start Preparing"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setRejectTarget(order);
                setRejectReason("");
                setActionError(null);
              }}
              className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
            >
              Reject Order
            </button>
          </>
        ) : null}

        {s === "preparing" ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void updateStatus(order.id, "ready_for_pickup")}
            className="rounded-xl bg-cb-navy px-3.5 py-1.5 text-xs font-semibold text-cb-white hover:bg-cb-navy/90 disabled:opacity-50"
          >
            {busy ? "Updating..." : "Mark Ready for Pickup"}
          </button>
        ) : null}

        {s === "ready_for_pickup" ? (
          <span className="rounded-lg bg-cb-orange/15 px-2.5 py-1 text-[11px] font-semibold text-cb-orange">
            Ready — Verify Student QR / PKP ID above to complete pickup
          </span>
        ) : null}

        <button
          type="button"
          onClick={() => setSelectedOrder(order)}
          className="rounded-xl border border-cb-grey bg-cb-white px-3 py-1.5 text-xs font-semibold text-cb-navy hover:border-cb-orange"
        >
          View Details
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-cb-navy">
            Incoming Order Management
          </h1>
          <p className="text-xs text-cb-navy/65">
            Manage immediate orders and scheduled campus pickup pre-orders
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refreshOrders()}
          className="rounded-xl border border-cb-grey bg-cb-white px-3.5 py-2 text-xs font-semibold text-cb-navy hover:border-cb-orange"
        >
          Refresh Orders
        </button>
      </div>

      {/* Student QR / Pickup ID Verification Bar */}
      <div className="rounded-2xl border border-cb-teal/40 bg-cb-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-xs font-bold text-cb-navy">
              Scan Pickup QR or Enter Pickup ID (Backup)
            </p>
            <p className="mt-0.5 text-[11px] text-cb-navy/70">
              Scan the student&apos;s QR code (primary) or enter{" "}
              <span className="font-mono font-semibold">PKP-XXXXXX</span> manually.
            </p>
          </div>
          {!cameraOpen ? (
            <button
              type="button"
              onClick={() => void startQrCamera()}
              className="rounded-xl bg-cb-navy px-3.5 py-2 text-xs font-semibold text-cb-white hover:bg-cb-navy/90"
            >
              Scan Pickup QR
            </button>
          ) : (
            <button
              type="button"
              onClick={stopQrCamera}
              className="rounded-xl border border-red-200 px-3.5 py-2 text-xs font-semibold text-red-600"
            >
              Stop Camera
            </button>
          )}
        </div>

        {cameraStatus ? (
          <p className="mt-2 text-xs text-amber-700">{cameraStatus}</p>
        ) : null}

        {cameraOpen ? (
          <div className="mt-3 overflow-hidden rounded-xl border border-cb-grey bg-black">
            <video ref={videoRef} className="max-h-56 w-full object-cover" muted />
          </div>
        ) : null}

        <div className="mt-3 flex flex-wrap gap-2">
          <input
            type="text"
            value={verifyToken}
            onChange={(e) => setVerifyToken(e.target.value)}
            placeholder="Manual Backup: PKP-XXXXXX or QR payload (CB-PKP:...)"
            className="min-w-[240px] flex-1 rounded-xl border border-cb-grey bg-cb-warm-white/60 px-3.5 py-2 font-mono text-xs text-cb-navy outline-none focus:border-cb-teal"
          />
          <button
            type="button"
            disabled={verifyingPickup || !verifyToken.trim()}
            onClick={() => void submitPickupVerification(verifyToken, "manual_code")}
            className="rounded-xl bg-cb-teal px-4 py-2 text-xs font-semibold text-cb-white hover:bg-cb-teal/90 disabled:opacity-50"
          >
            {verifyingPickup ? "Verifying..." : "Verify Manual Pickup"}
          </button>
        </div>
      </div>

      <div className="space-y-3 rounded-2xl border border-cb-grey bg-cb-white p-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Order ID, Pickup Code, or Student..."
            aria-label="Search restaurant orders"
            className="rounded-xl border border-cb-grey bg-cb-warm-white/60 px-3.5 py-2 text-sm text-cb-navy outline-none focus:border-cb-orange sm:col-span-2"
          />

          <select
            value={scheduleFilter}
            onChange={(e) =>
              setScheduleFilter(e.target.value as ScheduleFilter)
            }
            aria-label="Filter by schedule type"
            className="rounded-xl border border-cb-grey bg-cb-warm-white/60 px-3 py-2 text-xs font-medium text-cb-navy outline-none focus:border-cb-orange"
          >
            <option value="all">All Schedules</option>
            <option value="today">Today&apos;s Pickup Slots</option>
            <option value="preorders">Scheduled Pre-Orders</option>
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Filter by pickup date"
            className="rounded-xl border border-cb-grey bg-cb-warm-white/60 px-3 py-2 text-xs font-medium text-cb-navy outline-none focus:border-cb-orange"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {statusTabs.map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-cb-navy text-cb-white"
                    : "border border-cb-grey bg-cb-warm-white/60 text-cb-navy/80 hover:border-cb-orange"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {actionNotice ? (
        <div className="rounded-xl border border-cb-teal/40 bg-cb-teal/10 px-4 py-3 text-xs font-semibold text-cb-navy">
          {actionNotice}
        </div>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-red-700"
        >
          {actionError}
        </div>
      ) : null}

      {error ? (
        <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void refreshOrders()}
            className="rounded-lg bg-red-700 px-3 py-1 text-xs font-semibold text-white"
          >
            Retry
          </button>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="rounded-2xl border border-cb-grey bg-cb-white p-10 text-center">
          <p className="text-sm font-bold text-cb-navy">
            No orders match the current filters
          </p>
          <p className="mt-1 text-xs text-cb-navy/65">
            Switch status tabs or clear your search/date filter.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const isPreOrder = order.pickup_date > order.created_at.slice(0, 10);
            return (
              <div
                key={order.id}
                className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-cb-grey/70 pb-3.5">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-cb-orange">
                        {order.pickup_code}
                      </span>
                      <span className="text-sm font-bold text-cb-navy">
                        {order.student_name}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          ORDER_STATUS_STYLES[order.order_status]
                        }`}
                      >
                        {ORDER_STATUS_LABELS[order.order_status]}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                          isPreOrder
                            ? "bg-cb-navy text-cb-white"
                            : "bg-cb-warm-white text-cb-navy/80"
                        }`}
                      >
                        {isPreOrder ? "Scheduled Pre-Order" : "Same-Day Order"}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-cb-navy/65">
                      <span className="font-semibold text-cb-navy">
                        {order.restaurant_name}
                      </span>{" "}
                      &middot;{" "}
                      <span className="font-mono">Order ID: {order.id}</span>
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-base font-bold text-cb-navy">
                      &#8377;{Number(order.total_amount).toFixed(2)}
                    </p>
                    <p className="text-[11px] text-cb-navy/60">
                      Placed:{" "}
                      {new Date(order.created_at).toLocaleString("en-IN", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </p>
                  </div>
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-cb-warm-white/60 p-3 text-xs">
                    <p className="font-semibold text-cb-navy">Ordered Items</p>
                    <ul className="mt-1.5 space-y-1 text-cb-navy/80">
                      {order.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex justify-between gap-2"
                        >
                          <span>
                            {item.quantity}&times; {item.item_name}
                          </span>
                          <span className="font-semibold">
                            &#8377;{Number(item.subtotal).toFixed(2)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-xl bg-cb-warm-white/60 p-3 text-xs">
                    <p className="font-semibold text-cb-navy">
                      Scheduled Pickup Window
                    </p>
                    <p className="mt-1 text-sm font-bold text-cb-navy">
                      {order.pickup_date} &middot;{" "}
                      {order.start_time.slice(0, 5)}&ndash;
                      {order.end_time.slice(0, 5)}
                    </p>
                    <p className="mt-1 text-cb-navy/70">
                      Payment:{" "}
                      {PAYMENT_METHOD_LABELS[order.payment_method] ??
                        order.payment_method}{" "}
                      (
                      {PAYMENT_STATUS_LABELS[order.payment_status] ??
                        order.payment_status}
                      )
                    </p>
                    {order.cancellation_reason ? (
                      <p className="mt-1 text-red-700">
                        Reason: {order.cancellation_reason}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-cb-grey/70 pt-3">
                  {renderActionButtons(order)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Order Details Modal */}
      {selectedOrder ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-detail-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-cb-navy/50 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-cb-grey pb-3">
              <div>
                <h2
                  id="order-detail-modal-title"
                  className="text-lg font-bold text-cb-navy"
                >
                  Order {selectedOrder.pickup_code}
                </h2>
                <p className="font-mono text-[11px] text-cb-navy/60">
                  {selectedOrder.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="rounded-lg border border-cb-grey px-2.5 py-1 text-xs font-semibold text-cb-navy"
              >
                Close
              </button>
            </div>

            <div className="mt-4 space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="text-cb-navy/65">Student</span>
                <span className="font-semibold text-cb-navy">
                  {selectedOrder.student_name}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-cb-navy/65">Scheduled Slot</span>
                <span className="font-semibold text-cb-navy">
                  {selectedOrder.pickup_date} &middot;{" "}
                  {selectedOrder.start_time.slice(0, 5)}&ndash;
                  {selectedOrder.end_time.slice(0, 5)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-cb-navy/65">Current Status</span>
                <span className="font-semibold text-cb-navy">
                  {ORDER_STATUS_LABELS[selectedOrder.order_status]}
                </span>
              </div>
            </div>

            <div className="mt-4 border-t border-cb-grey pt-3">
              <p className="text-xs font-bold text-cb-navy">Item Breakdown</p>
              <ul className="mt-2 divide-y divide-cb-grey/60 text-xs">
                {selectedOrder.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex justify-between py-2 text-cb-navy/85"
                  >
                    <span>
                      {item.quantity}&times; {item.item_name} (&#8377;
                      {Number(item.unit_price).toFixed(2)})
                    </span>
                    <span className="font-semibold">
                      &#8377;{Number(item.subtotal).toFixed(2)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex justify-between border-t border-cb-grey pt-2 text-sm font-bold text-cb-navy">
                <span>Total Amount</span>
                <span>
                  &#8377;{Number(selectedOrder.total_amount).toFixed(2)}
                </span>
              </div>
            </div>

            <div className="mt-5 border-t border-cb-grey pt-4">
              {renderActionButtons(selectedOrder)}
            </div>
          </div>
        </div>
      ) : null}

      {/* Reject Reason Modal */}
      {rejectTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-order-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-cb-navy/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-2xl">
            <h3
              id="reject-order-title"
              className="text-lg font-bold text-cb-navy"
            >
              Reject Order {rejectTarget.pickup_code}?
            </h3>
            <p className="mt-1 text-xs text-cb-navy/70">
              Please provide a reason. The pickup slot capacity will be
              restored and the student will be notified.
            </p>

            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g., Ingredient out of stock for this slot"
              className="mt-3 w-full rounded-xl border border-cb-grey px-3 py-2 text-sm text-cb-navy outline-none focus:border-cb-orange"
            />

            {actionNotice ? (
        <div className="rounded-xl border border-cb-teal/40 bg-cb-teal/10 px-4 py-3 text-xs font-semibold text-cb-navy">
          {actionNotice}
        </div>
      ) : null}

      {actionError ? (
              <p className="mt-2 text-xs font-medium text-red-600">
                {actionError}
              </p>
            ) : null}

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="rounded-xl border border-cb-grey px-4 py-2 text-xs font-semibold text-cb-navy"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!rejectReason.trim() || busyOrderId === rejectTarget.id}
                onClick={() =>
                  void updateStatus(
                    rejectTarget.id,
                    "cancelled",
                    rejectReason.trim()
                  )
                }
                className="rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {busyOrderId === rejectTarget.id
                  ? "Rejecting..."
                  : "Confirm Reject"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
