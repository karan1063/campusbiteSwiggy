"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  fetchMenuItemsByRestaurant,
  fetchPickupSlots,
} from "@/features/student/api";
import { useCart } from "@/features/student/context/CartContext";
import type { PaymentMethod, PickupSlotRow } from "@/types/database";
import type { CheckoutOfferPreview, SmartOfferItem } from "@/types/offers";

interface CheckoutClientProps {
  studentName: string;
  studentEmail: string;
}

export function CheckoutClient({
  studentName,
  studentEmail,
}: CheckoutClientProps) {
  const router = useRouter();
  const { cart, totalItems, subtotal, clearCart } = useCart();

  const [slots, setSlots] = useState<PickupSlotRow[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedSlotId, setSelectedSlotId] = useState<string>("");
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("upi_simulated");
  const [isLoadingSlots, setIsLoadingSlots] = useState(true);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [unavailableNames, setUnavailableNames] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Stable idempotency key per checkout attempt to prevent duplicate submissions
  const idempotencyKeyRef = useRef<string | null>(null);
  const [fulfilmentType, setFulfilmentType] = useState<"pickup" | "delivery">(
    "pickup"
  );
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [appliedCouponCode, setAppliedCouponCode] = useState<string>("");
  const [usePoints, setUsePoints] = useState(false);
  const [offerPreview, setOfferPreview] = useState<CheckoutOfferPreview | null>(
    null
  );
  const [eligibleOffers, setEligibleOffers] = useState<SmartOfferItem[]>([]);
  const [previewBusy, setPreviewBusy] = useState(false);

  useEffect(() => {
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `cb-${Date.now()}`;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadSlots() {
      setIsLoadingSlots(true);
      setSlotsError(null);
      try {
        const data = await fetchPickupSlots();
        if (cancelled) return;
        const available = data.filter(
          (s) => s.is_active && s.capacity - s.current_bookings > 0
        );
        setSlots(available);
        if (available.length > 0) {
          setSelectedDate(available[0].pickup_date);
          setSelectedSlotId(available[0].id);
        }
      } catch (err) {
        if (!cancelled) {
          setSlotsError(
            err instanceof Error ? err.message : "Failed to load pickup slots."
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoadingSlots(false);
        }
      }
    }
    void loadSlots();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!cart.restaurantId || cart.items.length === 0) return;
    let cancelled = false;
    async function checkAvailability() {
      try {
        const dbItems = await fetchMenuItemsByRestaurant(cart.restaurantId!);
        if (cancelled) return;
        const availMap = new Map(dbItems.map((i) => [i.id, i.is_available]));
        const soldOut = cart.items
          .filter((ci) => availMap.get(ci.menuItemId) === false)
          .map((ci) => ci.name);
        setUnavailableNames(soldOut);
      } catch {
        // Server RPC place_demo_order still enforces availability
      }
    }
    void checkAvailability();
    return () => {
      cancelled = true;
    };
  }, [cart.restaurantId, cart.items]);

  const availableDates = useMemo(() => {
    const dates = new Set<string>();
    for (const s of slots) {
      dates.add(s.pickup_date);
    }
    return Array.from(dates);
  }, [slots]);

  const slotsForDate = useMemo(
    () => slots.filter((s) => s.pickup_date === selectedDate),
    [slots, selectedDate]
  );

  const previewOfferParams = useMemo(
    () =>
      cart.restaurantId && cart.items.length > 0
        ? {
            restaurantId: cart.restaurantId,
            items: cart.items.map((item) => ({
              menuItemId: item.menuItemId,
              quantity: item.quantity,
            })),
            couponCode: appliedCouponCode || null,
            redeemPoints: usePoints ? 999999 : 0,
            fulfilmentType,
          }
        : null,
    [
      cart.restaurantId,
      cart.items,
      appliedCouponCode,
      usePoints,
      fulfilmentType,
    ]
  );

  useEffect(() => {
    if (!previewOfferParams) return;
    let active = true;
    async function runPreview() {
      try {
        const res = await fetch("/api/student/offers/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(previewOfferParams),
        });
        if (res.ok && active) {
          const payload = (await res.json()) as {
            preview?: CheckoutOfferPreview;
          };
          if (payload.preview) {
            setOfferPreview(payload.preview);
          }
        }
      } catch {
        // Ignore transient preview errors; order RPC validates authoritatively
      } finally {
        if (active) setPreviewBusy(false);
      }
    }
    void runPreview();
    return () => {
      active = false;
    };
  }, [previewOfferParams]);

  useEffect(() => {
    let active = true;
    async function loadOffers() {
      try {
        const res = await fetch("/api/student/offers", { cache: "no-store" });
        if (!res.ok) return;
        const payload = (await res.json()) as { offers?: SmartOfferItem[] };
        if (active && Array.isArray(payload.offers)) {
          setEligibleOffers(
            payload.offers.filter(
              (o) =>
                o.campaign_scope !== "subscription" &&
                o.campaign_scope !== "group_order" &&
                (!o.restaurant_id || o.restaurant_id === cart.restaurantId)
            )
          );
        }
      } catch {
        // Optional helper
      }
    }
    void loadOffers();
    return () => {
      active = false;
    };
  }, [cart.restaurantId]);

  const deliveryFee =
    offerPreview?.delivery_fee ?? (fulfilmentType === "delivery" ? 20 : 0);
  const couponDiscount = offerPreview?.coupon_discount ?? 0;
  const loyaltyDiscount = offerPreview?.loyalty_discount ?? 0;
  const finalPayable =
    offerPreview?.final_payable_amount ?? subtotal + deliveryFee;

  async function handlePlaceOrder() {
    if (isSubmitting) return;
    setSubmitError(null);

    if (!cart.restaurantId || cart.items.length === 0) {
      setSubmitError("Your cart is empty.");
      return;
    }
    if (!selectedSlotId) {
      setSubmitError("Please select an available pickup slot.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: cart.restaurantId,
          pickupSlotId: selectedSlotId,
          paymentMethod,
          fulfilmentType,
          deliveryAddress:
            fulfilmentType === "delivery" ? deliveryAddress.trim() : undefined,
          couponCode: offerPreview?.coupon_valid
            ? offerPreview.coupon_code
            : undefined,
          redeemPoints: usePoints ? (offerPreview?.applied_points ?? 0) : 0,
          idempotencyKey: idempotencyKeyRef.current,
          items: cart.items.map((item) => ({
            menuItemId: item.menuItemId,
            quantity: item.quantity,
          })),
        }),
      });

      const payload = (await response.json()) as {
        orderId?: string;
        error?: string;
      };

      if (!response.ok || !payload.orderId) {
        setSubmitError(
          payload.error ?? "Unable to place order. Please try again."
        );
        setIsSubmitting(false);
        return;
      }

      clearCart();
      router.push(`/student/orders/${payload.orderId}?placed=1`);
    } catch {
      setSubmitError("Network error while placing order. Please try again.");
      setIsSubmitting(false);
    }
  }

  if (cart.items.length === 0) {
    return (
      <div className="rounded-2xl border border-cb-grey bg-cb-white p-10 text-center">
        <h1 className="text-xl font-bold text-cb-navy">
          Nothing to checkout yet
        </h1>
        <p className="mt-1.5 text-sm text-cb-navy/70">
          Add meals from a campus restaurant before checking out.
        </p>
        <Link
          href="/student/restaurants"
          className="mt-5 inline-block rounded-xl bg-cb-orange px-5 py-2.5 text-sm font-semibold text-cb-white hover:bg-cb-orange/90"
        >
          Browse Restaurants
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/student/cart"
          className="text-xs font-semibold text-cb-orange hover:underline"
        >
          &larr; Back to Cart
        </Link>
        <h1 className="mt-1 text-2xl font-bold text-cb-navy">Checkout</h1>
        <p className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-cb-teal/15 px-3 py-1 text-xs font-semibold text-cb-teal">
          Collect your order from the CampusBite pickup hub.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-2xl border border-cb-grey bg-cb-white p-5">
            <h2 className="text-base font-bold text-cb-navy">
              1. Student &amp; Kitchen Details
            </h2>
            <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-xl bg-cb-warm-white/70 p-3">
                <p className="text-xs font-medium text-cb-navy/60">Student</p>
                <p className="mt-0.5 font-semibold text-cb-navy">
                  {studentName}
                </p>
                <p className="text-xs text-cb-navy/70">{studentEmail}</p>
              </div>
              <div className="rounded-xl bg-cb-warm-white/70 p-3">
                <p className="text-xs font-medium text-cb-navy/60">
                  Selected Restaurant
                </p>
                <p className="mt-0.5 font-semibold text-cb-navy">
                  {cart.restaurantName}
                </p>
                <p className="text-xs text-cb-teal">
                  Fulfilment: CampusBite Pickup Hub
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-cb-grey bg-cb-white p-5">
            <h2 className="text-base font-bold text-cb-navy">
              2. Select Pickup Date &amp; Time Slot
            </h2>
            {isLoadingSlots ? (
              <div className="mt-3 h-24 animate-pulse rounded-xl bg-cb-warm-white" />
            ) : slotsError ? (
              <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {slotsError}
              </div>
            ) : availableDates.length === 0 ? (
              <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                No active pickup slots with remaining capacity are available
                right now.
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div>
                  <span className="block text-xs font-semibold uppercase tracking-wide text-cb-navy/70">
                    Fulfilment Mode
                  </span>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setFulfilmentType("pickup")}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                        fulfilmentType === "pickup"
                          ? "border-cb-navy bg-cb-navy text-cb-white"
                          : "border-cb-grey bg-cb-warm-white/60 text-cb-navy"
                      }`}
                    >
                      Campus Pickup Hub (QR)
                    </button>
                    <button
                      type="button"
                      onClick={() => setFulfilmentType("delivery")}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                        fulfilmentType === "delivery"
                          ? "border-cb-navy bg-cb-navy text-cb-white"
                          : "border-cb-grey bg-cb-warm-white/60 text-cb-navy"
                      }`}
                    >
                      Campus Delivery (OTP)
                    </button>
                  </div>
                  {fulfilmentType === "delivery" ? (
                    <input
                      type="text"
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Enter hostel / block / room for campus delivery..."
                      className="mt-2 w-full rounded-xl border border-cb-grey px-3 py-2 text-xs text-cb-navy focus:border-cb-orange focus:outline-none"
                    />
                  ) : null}
                </div>

                <div>
                  <span className="block text-xs font-semibold uppercase tracking-wide text-cb-navy/70">
                    Pickup Date
                  </span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {availableDates.map((date) => {
                      const active = selectedDate === date;
                      return (
                        <button
                          key={date}
                          type="button"
                          onClick={() => {
                            setSelectedDate(date);
                            const firstForDate = slots.find(
                              (s) => s.pickup_date === date
                            );
                            setSelectedSlotId(firstForDate?.id ?? "");
                          }}
                          className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                            active
                              ? "border-cb-navy bg-cb-navy text-cb-white"
                              : "border-cb-grey bg-cb-warm-white/60 text-cb-navy hover:border-cb-orange"
                          }`}
                        >
                          {date}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold uppercase tracking-wide text-cb-navy/70">
                    Pickup Time Window
                  </span>
                  <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
                    {slotsForDate.map((slot) => {
                      const remaining = slot.capacity - slot.current_bookings;
                      const selected = selectedSlotId === slot.id;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => setSelectedSlotId(slot.id)}
                          className={`rounded-xl border p-3 text-left transition-colors ${
                            selected
                              ? "border-cb-orange bg-cb-orange/10"
                              : "border-cb-grey bg-cb-white hover:border-cb-orange"
                          }`}
                        >
                          <p className="text-sm font-bold text-cb-navy">
                            {slot.start_time.slice(0, 5)} &ndash;{" "}
                            {slot.end_time.slice(0, 5)}
                          </p>
                          <p className="mt-0.5 text-xs text-cb-teal">
                            {remaining} of {slot.capacity} spots left
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-cb-grey bg-cb-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-cb-navy">
                3. Demo Payment Method
              </h2>
              <span className="rounded-full bg-cb-orange/15 px-2.5 py-0.5 text-[11px] font-semibold text-cb-orange">
                DEMO ONLY &middot; No real money
              </span>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentMethod("upi_simulated")}
                className={`rounded-xl border p-4 text-left transition-colors ${
                  paymentMethod === "upi_simulated"
                    ? "border-cb-orange bg-cb-orange/10"
                    : "border-cb-grey bg-cb-white hover:border-cb-orange"
                }`}
              >
                <p className="text-sm font-bold text-cb-navy">
                  UPI (Simulated)
                </p>
                <p className="mt-1 text-xs text-cb-navy/70">
                  Marks order as Demo Paid immediately. No UPI PIN or gateway.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod("cash_on_pickup")}
                className={`rounded-xl border p-4 text-left transition-colors ${
                  paymentMethod === "cash_on_pickup"
                    ? "border-cb-orange bg-cb-orange/10"
                    : "border-cb-grey bg-cb-white hover:border-cb-orange"
                }`}
              >
                <p className="text-sm font-bold text-cb-navy">
                  Cash at Pickup (Simulated)
                </p>
                <p className="mt-1 text-xs text-cb-navy/70">
                  Marks payment as Pending for collection at the pickup hub.
                </p>
              </button>
            </div>
          </section>
        </div>

        <aside className="h-fit rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs">
          <h2 className="text-base font-bold text-cb-navy">Order Summary</h2>
          <ul className="mt-3 divide-y divide-cb-grey/70 text-sm">
            {cart.items.map((item) => (
              <li
                key={item.menuItemId}
                className="flex items-center justify-between gap-2 py-2.5"
              >
                <span className="text-cb-navy/85">
                  {item.quantity}&times; {item.name}
                </span>
                <span className="shrink-0 font-semibold text-cb-navy">
                  &#8377;{(item.unitPrice * item.quantity).toFixed(2)}
                </span>
              </li>
            ))}
          </ul>

          {/* Coupons & Loyalty Points */}
          <div className="mt-4 space-y-3 border-t border-cb-grey pt-4">
            <div>
              <label
                htmlFor="checkout-coupon-code"
                className="block text-xs font-bold uppercase tracking-wide text-cb-navy/70"
              >
                Apply Coupon
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="checkout-coupon-code"
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Enter code (e.g. CAMPUS20)"
                  className="w-full rounded-xl border border-cb-grey bg-cb-warm-white/60 px-3 py-2 text-xs font-semibold uppercase text-cb-navy outline-none focus:border-cb-orange focus:bg-cb-white"
                />
                {appliedCouponCode ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCouponInput("");
                      setAppliedCouponCode("");
                    }}
                    className="shrink-0 rounded-xl border border-red-300 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50"
                  >
                    Remove
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={previewBusy || !couponInput.trim()}
                    onClick={() => setAppliedCouponCode(couponInput.trim())}
                    className="shrink-0 rounded-xl bg-cb-navy px-3.5 py-2 text-xs font-semibold text-cb-white hover:bg-cb-navy/90 disabled:opacity-50"
                  >
                    Apply
                  </button>
                )}
              </div>

              {offerPreview?.coupon_message ? (
                <p
                  className={`mt-1.5 text-[11px] font-semibold ${
                    offerPreview.coupon_valid ? "text-cb-teal" : "text-red-600"
                  }`}
                >
                  {offerPreview.coupon_message}
                </p>
              ) : null}

              {eligibleOffers.length > 0 && !appliedCouponCode ? (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {eligibleOffers.slice(0, 4).map((offer) => (
                    <button
                      key={offer.id}
                      type="button"
                      onClick={() => {
                        setCouponInput(offer.code);
                        setAppliedCouponCode(offer.code);
                      }}
                      className="rounded-full border border-cb-orange/40 bg-cb-orange/10 px-2.5 py-1 text-[10px] font-bold text-cb-orange hover:bg-cb-orange hover:text-cb-white"
                      title={offer.description}
                    >
                      {offer.code}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {offerPreview && offerPreview.available_points > 0 ? (
              <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-cb-teal/30 bg-cb-teal/5 p-3 text-xs">
                <div>
                  <p className="font-bold text-cb-navy">
                    Redeem CampusBite Points
                  </p>
                  <p className="text-[11px] text-cb-navy/70">
                    Available: {offerPreview.available_points} pts &middot; Max
                    usable: {offerPreview.max_redeemable_points} pts (&#8377;
                    {offerPreview.max_redeemable_points})
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={usePoints}
                  disabled={offerPreview.max_redeemable_points <= 0}
                  onChange={(e) => setUsePoints(e.target.checked)}
                  className="h-4 w-4 accent-cb-teal"
                />
              </label>
            ) : null}
          </div>

          <dl className="mt-4 space-y-2 border-t border-cb-grey pt-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-cb-navy/70">
                Original Subtotal ({totalItems} items)
              </dt>
              <dd className="font-semibold text-cb-navy">
                &#8377;{subtotal.toFixed(2)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-cb-navy/70">
                {fulfilmentType === "delivery"
                  ? "Campus Delivery Fee"
                  : "Campus Hub Handling Fee"}
              </dt>
              <dd className="font-semibold text-cb-navy">
                &#8377;{deliveryFee.toFixed(2)}
              </dd>
            </div>
            {couponDiscount > 0 ? (
              <div className="flex justify-between text-cb-teal">
                <dt>Coupon ({offerPreview?.coupon_code})</dt>
                <dd className="font-semibold">
                  -&#8377;{couponDiscount.toFixed(2)}
                </dd>
              </div>
            ) : null}
            {loyaltyDiscount > 0 ? (
              <div className="flex justify-between text-cb-teal">
                <dt>
                  Reward Points ({offerPreview?.applied_points} pts)
                </dt>
                <dd className="font-semibold">
                  -&#8377;{loyaltyDiscount.toFixed(2)}
                </dd>
              </div>
            ) : null}
            <div className="flex justify-between border-t border-cb-grey pt-2.5 text-base">
              <dt className="font-bold text-cb-navy">Final Payable</dt>
              <dd className="font-bold text-cb-navy">
                &#8377;{finalPayable.toFixed(2)}
              </dd>
            </div>
          </dl>

          {unavailableNames.length > 0 ? (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-900"
            >
              Sold out / unavailable: {unavailableNames.join(", ")}. Please
              remove them from your cart before placing this order.
            </div>
          ) : null}

          {submitError ? (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700"
            >
              {submitError}
            </div>
          ) : null}

          <button
            type="button"
            onClick={handlePlaceOrder}
            disabled={
              isSubmitting ||
              isLoadingSlots ||
              !selectedSlotId ||
              unavailableNames.length > 0
            }
            className="mt-5 flex w-full items-center justify-center rounded-xl bg-cb-orange px-4 py-3 text-sm font-semibold text-cb-white shadow-xs transition-colors hover:bg-cb-orange/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Placing Order..." : "Confirm & Place Demo Order"}
          </button>
        </aside>
      </div>
    </div>
  );
}
