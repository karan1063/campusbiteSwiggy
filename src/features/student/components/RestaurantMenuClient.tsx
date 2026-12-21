"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { FoodImage } from "@/features/student/components/FoodImage";
import { PickupSlotsPreview } from "@/features/student/components/PickupSlotsPreview";
import { useCart } from "@/features/student/context/CartContext";
import type {
  MenuItemRow,
  PickupSlotRow,
  RestaurantRow,
} from "@/types/database";

interface RestaurantMenuClientProps {
  initialRestaurant: RestaurantRow | null;
  initialMenuItems: MenuItemRow[];
  initialSlots: PickupSlotRow[];
  initialError: string | null;
}

export function RestaurantMenuClient({
  initialRestaurant,
  initialMenuItems,
  initialSlots,
  initialError,
}: RestaurantMenuClientProps) {
  const {
    addItem,
    incrementItem,
    decrementItem,
    getItemQuantity,
  } = useCart();

  const [restaurant] = useState<RestaurantRow | null>(initialRestaurant);
  const [menuItems] = useState<MenuItemRow[]>(initialMenuItems);
  const [slots] = useState<PickupSlotRow[]>(initialSlots);
  const isLoading = false;
  const error = initialError;
  const [bannerFailed, setBannerFailed] = useState(false);

  const groupedByCategory = useMemo(() => {
    const groups = new Map<string, MenuItemRow[]>();
    for (const item of menuItems) {
      const list = groups.get(item.category) ?? [];
      list.push(item);
      groups.set(item.category, list);
    }
    return Array.from(groups.entries());
  }, [menuItems]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-44 animate-pulse rounded-2xl border border-cb-grey bg-cb-white" />
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-32 animate-pulse rounded-2xl border border-cb-grey bg-cb-white"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Link
          href="/student/restaurants"
          className="text-xs font-semibold text-cb-orange hover:underline"
        >
          &larr; Back to Restaurants
        </Link>
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Unable to load menu: {error}
        </div>
      </div>
    );
  }

  if (!restaurant) {
    return (
      <div className="rounded-2xl border border-cb-grey bg-cb-white p-8 text-center">
        <p className="text-base font-bold text-cb-navy">Restaurant not found</p>
        <Link
          href="/student/restaurants"
          className="mt-4 inline-block rounded-xl bg-cb-orange px-4 py-2 text-xs font-semibold text-cb-white"
        >
          Browse Restaurants
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/student/restaurants"
          className="text-xs font-semibold text-cb-orange hover:underline"
        >
          &larr; Back to Restaurants
        </Link>

        <section className="mt-3 overflow-hidden rounded-2xl border border-cb-grey bg-cb-white shadow-xs">
          <div className="grid md:grid-cols-3">
            <div className="relative h-44 bg-gradient-to-br from-cb-orange/20 via-cb-warm-white to-cb-teal/20 md:h-auto">
              {restaurant.image_url && !bannerFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={restaurant.image_url}
                  alt={restaurant.name}
                  onError={() => setBannerFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center p-6 text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-cb-orange text-lg font-bold text-cb-white shadow-xs">
                    {restaurant.name
                      .replace(/^\[DEMO\]\s*/i, "")
                      .slice(0, 2)
                      .toUpperCase()}
                  </span>
                  <span className="mt-2 text-xs font-medium text-cb-navy/60">
                    Demo Campus Kitchen
                  </span>
                </div>
              )}
            </div>

            <div className="p-6 md:col-span-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    restaurant.is_active
                      ? "bg-cb-teal/15 text-cb-teal"
                      : "bg-cb-grey text-cb-navy/75"
                  }`}
                >
                  {restaurant.is_active ? "Active" : "Inactive"}
                </span>
                {restaurant.cuisine ? (
                  <span className="rounded-full bg-cb-orange/15 px-2.5 py-0.5 text-xs font-semibold text-cb-orange">
                    {restaurant.cuisine}
                  </span>
                ) : null}
                <span className="text-xs text-cb-navy/60">
                  {restaurant.address}
                </span>
              </div>
              <h1 className="mt-3 text-2xl font-bold text-cb-navy">
                {restaurant.name}
              </h1>
              <p className="mt-2 text-sm text-cb-navy/75">
                {restaurant.description}
              </p>
            </div>
          </div>
        </section>
      </div>

      {groupedByCategory.length === 0 ? (
        <div className="rounded-2xl border border-cb-grey bg-cb-white p-8 text-center text-sm text-cb-navy/70">
          No menu items found for this restaurant.
        </div>
      ) : (
        <div className="space-y-8">
          {groupedByCategory.map(([category, items]) => (
            <section key={category} className="space-y-3">
              <h2 className="text-lg font-bold text-cb-navy">{category}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                {items.map((item) => {
                  const qty = getItemQuantity(item.id);
                  const canOrder = item.is_available && restaurant.is_active;

                  return (
                    <div
                      key={item.id}
                      className="flex justify-between gap-4 rounded-2xl border border-cb-grey bg-cb-white p-4"
                    >
                      <div className="flex flex-1 flex-col justify-between">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-sm font-bold text-cb-navy">
                              {item.name}
                            </h3>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                                item.is_available
                                  ? "bg-cb-teal/15 text-cb-teal"
                                  : "bg-cb-grey text-cb-navy/70"
                              }`}
                            >
                              {item.is_available ? "Available" : "Unavailable"}
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-cb-navy/70">
                            {item.description}
                          </p>
                        </div>

                        <div className="mt-3 flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-cb-navy">
                            &#8377;{Number(item.price).toFixed(2)}
                          </span>

                          {!canOrder ? (
                            <button
                              type="button"
                              disabled
                              className="cursor-not-allowed rounded-xl bg-cb-grey px-3 py-1.5 text-xs font-semibold text-cb-navy/60"
                            >
                              Unavailable
                            </button>
                          ) : qty > 0 ? (
                            <div className="inline-flex items-center rounded-xl border border-cb-orange bg-cb-warm-white">
                              <button
                                type="button"
                                onClick={() => decrementItem(item.id)}
                                aria-label={`Decrease ${item.name}`}
                                className="px-2.5 py-1 text-sm font-bold text-cb-orange"
                              >
                                &minus;
                              </button>
                              <span className="min-w-7 text-center text-xs font-bold text-cb-navy">
                                {qty}
                              </span>
                              <button
                                type="button"
                                onClick={() => incrementItem(item.id)}
                                aria-label={`Increase ${item.name}`}
                                className="px-2.5 py-1 text-sm font-bold text-cb-orange"
                              >
                                +
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => addItem(restaurant, item)}
                              className="rounded-xl bg-cb-orange px-3.5 py-1.5 text-xs font-semibold text-cb-white transition-colors hover:bg-cb-orange/90"
                            >
                              Add to Cart
                            </button>
                          )}
                        </div>
                      </div>

                      <FoodImage
                        src={item.image_url}
                        alt={item.name}
                        category={item.category}
                        className="aspect-[4/3] w-28 shrink-0 rounded-xl border border-cb-grey"
                      />
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      <section className="space-y-3 border-t border-cb-grey pt-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-cb-navy">
            Available Pickup Slots (Preview)
          </h2>
          <span className="text-xs text-cb-navy/65">
            Booking opens in Phase 5
          </span>
        </div>
        <PickupSlotsPreview slots={slots} isLoading={false} error={null} />
      </section>
    </div>
  );
}
