"use client";

import QRCode from "qrcode";
import { useCallback, useEffect, useState } from "react";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";

interface OrderPickupPass {
  id: string;
  order_id: string;
  pickup_ref: string;
  qr_payload: string;
  pass_status: string;
  pickup_date: string;
  restaurant_name: string;
  collected_at: string | null;
  instructions: string;
}

interface DeliveryTracking {
  order_id: string;
  fulfilment_type: string;
  delivery_address: string;
  delivery_status: string;
  partner_name: string | null;
  partner_contact: string | null;
  otp: string | null;
  otp_expires_at: string | null;
  timestamps: Record<string, string | null>;
  updated_at: string;
}

const DELIVERY_STEPS: {
  key: string;
  label: string;
  tsKey: string;
}[] = [
  { key: "order_confirmed", label: "1. Order Confirmed", tsKey: "confirmed_at" },
  {
    key: "restaurant_preparing",
    label: "2. Restaurant Preparing",
    tsKey: "preparing_at",
  },
  {
    key: "ready_for_pickup",
    label: "3. Ready for Pickup",
    tsKey: "ready_at",
  },
  {
    key: "partner_assigned",
    label: "4. Partner Assigned (Pending Acceptance)",
    tsKey: "assigned_at",
  },
  {
    key: "partner_accepted",
    label: "5. Partner Accepted",
    tsKey: "accepted_at",
  },
  {
    key: "reached_restaurant",
    label: "6. Reached Restaurant",
    tsKey: "reached_restaurant_at",
  },
  {
    key: "order_picked_up",
    label: "7. Order Picked Up",
    tsKey: "picked_up_at",
  },
  { key: "on_the_way", label: "8. On the Way", tsKey: "on_the_way_at" },
  {
    key: "arrived_at_destination",
    label: "9. Arrived at Destination",
    tsKey: "arrived_at",
  },
  {
    key: "delivered_otp_verified",
    label: "10. Delivered — OTP Verified",
    tsKey: "delivered_at",
  },
];

export function OrderFulfilmentSection({ orderId }: { orderId: string }) {
  const [pickupPass, setPickupPass] = useState<OrderPickupPass | null>(null);
  const [delivery, setDelivery] = useState<DeliveryTracking | null>(null);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadTracking = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders/${orderId}/tracking`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const json = (await res.json()) as {
        pickupPass?: OrderPickupPass | null;
        deliveryTracking?: DeliveryTracking | null;
      };
      setPickupPass(json.pickupPass ?? null);
      setDelivery(json.deliveryTracking ?? null);
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    void loadTracking();
    const timer = setInterval(() => void loadTracking(), 10000);

    let channel: ReturnType<
      ReturnType<typeof getSupabaseBrowserClient>["channel"]
    > | null = null;

    if (isSupabaseConfigured()) {
      const supabase = getSupabaseBrowserClient();
      channel = supabase
        .channel(`order-fulfilment-${orderId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "order_deliveries",
            filter: `order_id=eq.${orderId}`,
          },
          () => void loadTracking()
        )
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "pickup_passes",
            filter: `order_id=eq.${orderId}`,
          },
          () => void loadTracking()
        )
        .subscribe();
    }

    return () => {
      clearInterval(timer);
      if (channel && isSupabaseConfigured()) {
        void getSupabaseBrowserClient().removeChannel(channel);
      }
    };
  }, [orderId, loadTracking]);

  useEffect(() => {
    let active = true;
    if (
      pickupPass &&
      (pickupPass.pass_status === "ready_for_pickup" ||
        pickupPass.pass_status === "available_at_hub")
    ) {
      void QRCode.toDataURL(pickupPass.qr_payload, {
        width: 192,
        margin: 1,
        color: { dark: "#171B2E", light: "#FFFFFF" },
      }).then((url) => {
        if (active) setQrUrl(url);
      });
    }
    return () => {
      active = false;
    };
  }, [pickupPass]);

  if (loading) {
    return (
      <div className="rounded-2xl border border-cb-grey bg-cb-white p-5 text-xs text-cb-navy/60">
        Loading fulfilment &amp; verification details...
      </div>
    );
  }

  if (delivery) {
    const activeIdx = DELIVERY_STEPS.findIndex(
      (s) => s.key === delivery.delivery_status
    );
    return (
      <section className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-cb-navy">
              Live Campus Delivery Tracking
            </h2>
            <p className="text-xs text-cb-navy/70">
              Destination: <strong>{delivery.delivery_address}</strong>
            </p>
          </div>
          <span className="text-[11px] text-cb-navy/60">
            Last updated:{" "}
            {new Date(delivery.updated_at).toLocaleTimeString("en-IN")}
          </span>
        </div>

        {delivery.partner_name ? (
          <div className="rounded-xl bg-cb-warm-white p-3 text-xs text-cb-navy">
            Delivery Partner: <strong>{delivery.partner_name}</strong>{" "}
            {delivery.partner_contact ? `(${delivery.partner_contact})` : ""}
          </div>
        ) : null}

        {delivery.delivery_status === "partner_rejected" ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
            Delivery partner declined this assignment. Awaiting reassignment.
          </div>
        ) : null}

        {delivery.otp ? (
          <div className="rounded-xl border-2 border-cb-teal bg-cb-teal/10 p-4 text-center">
            <p className="text-xs font-bold uppercase text-cb-teal">
              Delivery Verification OTP
            </p>
            <p className="mt-1 font-mono text-2xl font-bold tracking-widest text-cb-navy">
              {delivery.otp}
            </p>
            <p className="mt-1 text-[11px] text-cb-navy/75">
              Share this 6-digit OTP with your delivery partner at handover.
            </p>
          </div>
        ) : null}

        <ol className="space-y-2.5 border-l-2 border-cb-grey pl-4">
          {DELIVERY_STEPS.map((step, idx) => {
            const completed = idx < activeIdx || delivery.delivery_status === "delivered_otp_verified";
            const current = idx === activeIdx && delivery.delivery_status !== "delivered_otp_verified";
            const ts = delivery.timestamps?.[step.tsKey];
            return (
              <li key={step.key} className="relative text-xs">
                <span
                  className={`absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full ${
                    completed
                      ? "bg-cb-teal"
                      : current
                      ? "bg-cb-orange ring-4 ring-cb-orange/20"
                      : "bg-cb-grey"
                  }`}
                />
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={
                      completed || current
                        ? "font-bold text-cb-navy"
                        : "text-cb-navy/45"
                    }
                  >
                    {step.label}
                  </span>
                  {ts ? (
                    <span className="text-[11px] text-cb-navy/60">
                      {new Date(ts).toLocaleTimeString("en-IN")}
                    </span>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    );
  }

  if (pickupPass) {
    const isReady =
      pickupPass.pass_status === "ready_for_pickup" ||
      pickupPass.pass_status === "available_at_hub";

    return (
      <section className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-cb-navy">
              Order Pickup QR Pass
            </h2>
            <p className="text-xs text-cb-navy/70">
              {pickupPass.restaurant_name} · Order{" "}
              <span className="font-mono">{pickupPass.order_id.slice(0, 8)}</span>{" "}
              · Ref:{" "}
              <span className="font-mono font-bold text-cb-orange">
                {pickupPass.pickup_ref}
              </span>
            </p>
          </div>
          <span className="rounded-full bg-cb-navy/10 px-3 py-1 text-[11px] font-semibold uppercase text-cb-navy">
            {pickupPass.pass_status.replaceAll("_", " ")}
          </span>
        </div>

        {isReady && qrUrl ? (
          <div className="flex flex-col items-center rounded-xl border border-cb-teal/40 bg-cb-warm-white p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={qrUrl}
              alt={`Pickup QR ${pickupPass.pickup_ref}`}
              className="h-44 w-44 rounded-lg bg-cb-white p-1"
            />
            <p className="mt-2 text-center text-xs font-semibold text-cb-teal">
              Show this QR code at {pickupPass.restaurant_name} to verify pickup.
            </p>
            <p className="mt-1 text-[11px] text-cb-navy/70">
              {pickupPass.instructions}
            </p>
          </div>
        ) : pickupPass.pass_status === "collected" ? (
          <p className="text-xs font-semibold text-cb-teal">
            ✓ Picked Up on{" "}
            {pickupPass.collected_at
              ? new Date(pickupPass.collected_at).toLocaleString("en-IN")
              : "record"}
          </p>
        ) : (
          <p className="text-xs text-cb-navy/70">
            Your unique pickup QR code will appear here automatically once the restaurant marks your order Ready for Pickup.
          </p>
        )}
      </section>
    );
  }

  return null;
}
