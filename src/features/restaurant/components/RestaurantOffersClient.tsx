"use client";

import { useEffect, useState, type FormEvent } from "react";

interface RestaurantOffer {
  id: string;
  restaurant_id: string;
  restaurant_name: string;
  code: string;
  title: string;
  description: string;
  discount_type: "percentage" | "flat";
  discount_value: number;
  max_discount_cap: number | null;
  min_order_amount: number;
  total_redemption_limit: number | null;
  per_student_limit: number;
  current_redemptions: number;
  total_discount_given: number;
  expires_at: string | null;
  is_active: boolean;
}

interface OwnedRestaurant {
  id: string;
  name: string;
}

export function RestaurantOffersClient() {
  const [offers, setOffers] = useState<RestaurantOffer[]>([]);
  const [restaurants, setRestaurants] = useState<OwnedRestaurant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [restaurantId, setRestaurantId] = useState("");
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState<"percentage" | "flat">(
    "percentage"
  );
  const [discountValue, setDiscountValue] = useState("15");
  const [maxCap, setMaxCap] = useState("50");
  const [minOrder, setMinOrder] = useState("150");
  const [totalLimit, setTotalLimit] = useState("100");
  const [saving, setSaving] = useState(false);
  const [formMsg, setFormMsg] = useState<string | null>(null);

  async function loadOffers() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/restaurant/offers", { cache: "no-store" });
      const payload = (await res.json()) as {
        offers?: RestaurantOffer[];
        restaurants?: OwnedRestaurant[];
        error?: string;
      };
      if (!res.ok) {
        setError(payload.error ?? "Failed to load restaurant offers.");
      } else {
        setOffers(payload.offers ?? []);
        const rests = payload.restaurants ?? [];
        setRestaurants(rests);
        if (rests.length > 0 && !restaurantId) {
          setRestaurantId(rests[0].id);
        }
      }
    } catch {
      setError("Network error while loading restaurant offers.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const res = await fetch("/api/restaurant/offers", { cache: "no-store" });
        const payload = (await res.json()) as {
          offers?: RestaurantOffer[];
          restaurants?: OwnedRestaurant[];
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setError(payload.error ?? "Failed to load restaurant offers.");
        } else {
          setOffers(payload.offers ?? []);
          const rests = payload.restaurants ?? [];
          setRestaurants(rests);
          if (rests.length > 0) {
            setRestaurantId((prev) => prev || rests[0].id);
          }
        }
      } catch {
        if (active) setError("Network error while loading restaurant offers.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormMsg(null);
    try {
      const res = await fetch("/api/restaurant/offers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId,
          code,
          title,
          description,
          discountType,
          discountValue: Number(discountValue),
          maxDiscountCap: discountType === "percentage" && maxCap ? Number(maxCap) : null,
          minOrderAmount: Number(minOrder || 0),
          totalLimit: totalLimit ? Number(totalLimit) : null,
          perStudentLimit: 2,
          isActive: true,
        }),
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFormMsg(payload.error ?? "Failed to create offer.");
      } else {
        setCode("");
        setTitle("");
        setDescription("");
        setFormMsg("Restaurant-funded offer created!");
        await loadOffers();
      }
    } catch {
      setFormMsg("Network error while saving offer.");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(offer: RestaurantOffer) {
    await fetch("/api/restaurant/offers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        couponId: offer.id,
        restaurantId: offer.restaurant_id,
        code: offer.code,
        title: offer.title,
        description: offer.description,
        discountType: offer.discount_type,
        discountValue: offer.discount_value,
        maxDiscountCap: offer.max_discount_cap,
        minOrderAmount: offer.min_order_amount,
        totalLimit: offer.total_redemption_limit,
        perStudentLimit: offer.per_student_limit,
        expiresAt: offer.expires_at,
        isActive: !offer.is_active,
      }),
    });
    await loadOffers();
  }

  return (
    <div className="space-y-6">
      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
          {error}
        </div>
      ) : null}

      <form
        onSubmit={handleCreate}
        className="space-y-4 rounded-2xl border border-cb-grey bg-cb-white p-5"
      >
        <div>
          <h2 className="text-base font-bold text-cb-navy">
            Create Restaurant-Funded Offer
          </h2>
          <p className="text-xs text-cb-navy/65">
            Discounts created here are funded by your restaurant and apply only
            to your assigned kitchen.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <select
            value={restaurantId}
            onChange={(e) => setRestaurantId(e.target.value)}
            required
            className="rounded-xl border border-cb-grey px-3 py-2 text-xs font-semibold text-cb-navy"
          >
            {restaurants.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            required
            placeholder="Code (e.g. LUNCH20)"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="rounded-xl border border-cb-grey px-3 py-2 text-xs font-semibold uppercase text-cb-navy"
          />
          <input
            type="text"
            required
            placeholder="Offer title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-xl border border-cb-grey px-3 py-2 text-xs text-cb-navy"
          />
          <select
            value={discountType}
            onChange={(e) =>
              setDiscountType(e.target.value as "percentage" | "flat")
            }
            className="rounded-xl border border-cb-grey px-3 py-2 text-xs font-semibold text-cb-navy"
          >
            <option value="percentage">Percentage (%)</option>
            <option value="flat">Flat Discount (₹)</option>
          </select>
          <input
            type="number"
            required
            min={1}
            placeholder="Discount Value"
            value={discountValue}
            onChange={(e) => setDiscountValue(e.target.value)}
            className="rounded-xl border border-cb-grey px-3 py-2 text-xs text-cb-navy"
          />
          <input
            type="number"
            min={0}
            placeholder="Min Order (₹)"
            value={minOrder}
            onChange={(e) => setMinOrder(e.target.value)}
            className="rounded-xl border border-cb-grey px-3 py-2 text-xs text-cb-navy"
          />
          {discountType === "percentage" ? (
            <input
              type="number"
              min={1}
              placeholder="Max Discount Cap (₹)"
              value={maxCap}
              onChange={(e) => setMaxCap(e.target.value)}
              className="rounded-xl border border-cb-grey px-3 py-2 text-xs text-cb-navy"
            />
          ) : null}
          <input
            type="number"
            min={1}
            placeholder="Total Redemption Limit"
            value={totalLimit}
            onChange={(e) => setTotalLimit(e.target.value)}
            className="rounded-xl border border-cb-grey px-3 py-2 text-xs text-cb-navy"
          />
          <input
            type="text"
            placeholder="Short description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="rounded-xl border border-cb-grey px-3 py-2 text-xs text-cb-navy"
          />
        </div>

        {formMsg ? (
          <p className="text-xs font-semibold text-cb-teal">{formMsg}</p>
        ) : null}

        <button
          type="submit"
          disabled={saving || !restaurantId}
          className="rounded-xl bg-cb-orange px-4 py-2 text-xs font-bold text-cb-white hover:bg-cb-orange/90 disabled:opacity-50"
        >
          {saving ? "Saving..." : "Create Restaurant Offer"}
        </button>
      </form>

      <div className="space-y-3">
        <h2 className="text-base font-bold text-cb-navy">
          Your Restaurant Offers ({offers.length})
        </h2>
        {loading ? (
          <div className="h-32 animate-pulse rounded-2xl border border-cb-grey bg-cb-white" />
        ) : offers.length === 0 ? (
          <div className="rounded-2xl border border-cb-grey bg-cb-white p-6 text-xs text-cb-navy/70">
            No restaurant-funded offers created yet.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {offers.map((offer) => (
              <div
                key={offer.id}
                className="flex flex-col justify-between rounded-2xl border border-cb-grey bg-cb-white p-4"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded-lg bg-cb-orange/15 px-2.5 py-1 font-mono text-xs font-bold text-cb-orange">
                      {offer.code}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        offer.is_active
                          ? "bg-cb-teal/15 text-cb-teal"
                          : "bg-cb-grey text-cb-navy/70"
                      }`}
                    >
                      {offer.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-bold text-cb-navy">
                    {offer.title}
                  </h3>
                  <p className="text-xs text-cb-navy/65">
                    {offer.restaurant_name} &middot; Min &#8377;
                    {Number(offer.min_order_amount).toFixed(0)}
                  </p>
                  <p className="mt-2 text-xs font-semibold text-cb-navy">
                    Redemptions: {offer.current_redemptions}
                    {offer.total_redemption_limit
                      ? ` / ${offer.total_redemption_limit}`
                      : ""}{" "}
                    &middot; Discount Given: &#8377;
                    {Number(offer.total_discount_given).toFixed(0)}
                  </p>
                </div>

                <div className="mt-3 flex justify-end border-t border-cb-grey/60 pt-3">
                  <button
                    type="button"
                    onClick={() => void handleToggle(offer)}
                    className="rounded-lg border border-cb-grey px-3 py-1 text-xs font-semibold text-cb-navy hover:border-cb-orange"
                  >
                    {offer.is_active ? "Deactivate" : "Activate"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
