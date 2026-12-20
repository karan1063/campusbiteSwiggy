"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  fetchMenuItemsByRestaurant,
  fetchRestaurantById,
} from "@/features/student/api";
import { useCart } from "@/features/student/context/CartContext";
import type { MenuItemRow } from "@/types/database";

export function CartPageClient() {
  const {
    cart,
    totalItems,
    subtotal,
    incrementItem,
    decrementItem,
    removeItem,
    clearCart,
  } = useCart();

  const [menuMap, setMenuMap] = useState<Record<string, MenuItemRow>>({});
  const [restaurantActive, setRestaurantActive] = useState(true);
  const [isValidating, setIsValidating] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    if (!cart.restaurantId || cart.items.length === 0) {
      return;
    }

    let cancelled = false;
    async function validateCartItems() {
      setIsValidating(true);
      setValidationError(null);
      try {
        const [rest, items] = await Promise.all([
          fetchRestaurantById(cart.restaurantId!),
          fetchMenuItemsByRestaurant(cart.restaurantId!),
        ]);
        if (cancelled) return;
        setRestaurantActive(Boolean(rest?.is_active));
        const map: Record<string, MenuItemRow> = {};
        for (const item of items) {
          map[item.id] = item;
        }
        setMenuMap(map);
      } catch (err) {
        if (!cancelled) {
          setValidationError(
            err instanceof Error
              ? err.message
              : "Could not verify item availability."
          );
        }
      } finally {
        if (!cancelled) {
          setIsValidating(false);
        }
      }
    }
    void validateCartItems();
    return () => {
      cancelled = true;
    };
  }, [cart.restaurantId, cart.items.length]);

  const unavailableIds = cart.items
    .filter((item) => {
      const dbItem = menuMap[item.menuItemId];
      return dbItem ? !dbItem.is_available : false;
    })
    .map((item) => item.menuItemId);

  const hasUnavailableItems = unavailableIds.length > 0 || !restaurantActive;
  const handlingFee = 0;
  const grandTotal = subtotal + handlingFee;

  if (cart.items.length === 0) {
    return (
      <div className="rounded-2xl border border-cb-grey bg-cb-white p-10 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-cb-warm-white text-cb-orange">
          <svg
            className="h-7 w-7"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.8}
            stroke="currentColor"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M2.25 3h1.386c.51 0 .955.343 1.087.835l.383 1.437M7.5 14.25a3 3 0 0 0-3 3h15.75m-12.75-3h11.218c1.121-2.3 2.1-4.684 2.924-7.138a60.114 60.114 0 0 0-16.536-1.84M7.5 14.25 5.106 5.272M6 20.25a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Zm12.75 0a.75.75 0 1 1-1.5 0 .75.75 0 0 1 1.5 0Z"
            />
          </svg>
        </div>
        <h1 className="mt-4 text-xl font-bold text-cb-navy">
          Your cart is empty
        </h1>
        <p className="mt-1.5 text-sm text-cb-navy/70">
          Add meals from a campus restaurant to schedule your pickup.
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/student/restaurants"
            className="text-xs font-semibold text-cb-orange hover:underline"
          >
            &larr; Continue Shopping
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-cb-navy">
            Your Cart ({totalItems} {totalItems === 1 ? "item" : "items"})
          </h1>
          <p className="text-sm text-cb-navy/70">
            Ordering from{" "}
            <Link
              href={`/student/restaurants/${cart.restaurantId}`}
              className="font-semibold text-cb-navy underline decoration-cb-orange"
            >
              {cart.restaurantName}
            </Link>
          </p>
        </div>
        <button
          type="button"
          onClick={clearCart}
          className="rounded-xl border border-cb-grey bg-cb-white px-3.5 py-2 text-xs font-semibold text-red-600 hover:border-red-300 hover:bg-red-50"
        >
          Clear Cart
        </button>
      </div>

      {validationError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
          {validationError}
        </div>
      ) : null}

      {hasUnavailableItems && !isValidating ? (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm font-medium text-amber-900"
        >
          {!restaurantActive
            ? "This restaurant is currently inactive. Please clear your cart and choose another restaurant."
            : "One or more items in your cart are currently unavailable. Remove unavailable items before proceeding to checkout."}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          {cart.items.map((item) => {
            const dbItem = menuMap[item.menuItemId];
            const isUnavailable = dbItem ? !dbItem.is_available : false;

            return (
              <div
                key={item.menuItemId}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-cb-grey bg-cb-white p-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-cb-grey bg-cb-warm-white text-xs font-bold text-cb-orange">
                    {dbItem?.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={dbItem.image_url}
                        alt={item.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      item.category.slice(0, 3).toUpperCase()
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-sm font-bold text-cb-navy">
                        {item.name}
                      </h2>
                      {isUnavailable ? (
                        <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                          Unavailable
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-cb-navy/65">
                      &#8377;{item.unitPrice.toFixed(2)} each &middot;{" "}
                      {item.category}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="inline-flex items-center rounded-xl border border-cb-grey bg-cb-warm-white/60">
                    <button
                      type="button"
                      onClick={() => decrementItem(item.menuItemId)}
                      aria-label={`Decrease ${item.name}`}
                      className="px-3 py-1.5 text-sm font-bold text-cb-navy hover:text-cb-orange"
                    >
                      &minus;
                    </button>
                    <span className="min-w-8 text-center text-xs font-bold text-cb-navy">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => incrementItem(item.menuItemId)}
                      disabled={isUnavailable}
                      aria-label={`Increase ${item.name}`}
                      className="px-3 py-1.5 text-sm font-bold text-cb-navy hover:text-cb-orange disabled:opacity-40"
                    >
                      +
                    </button>
                  </div>

                  <span className="min-w-20 text-right text-sm font-bold text-cb-navy">
                    &#8377;{(item.unitPrice * item.quantity).toFixed(2)}
                  </span>

                  <button
                    type="button"
                    onClick={() => removeItem(item.menuItemId)}
                    className="text-xs font-semibold text-red-600 hover:underline"
                  >
                    Remove
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <aside className="h-fit rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs">
          <h2 className="text-base font-bold text-cb-navy">Price Summary</h2>
          <dl className="mt-4 space-y-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-cb-navy/70">Items ({totalItems})</dt>
              <dd className="font-semibold text-cb-navy">
                &#8377;{subtotal.toFixed(2)}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-cb-navy/70">Campus Hub Pickup Fee</dt>
              <dd className="font-semibold text-cb-teal">
                &#8377;{handlingFee.toFixed(2)}
              </dd>
            </div>
            <div className="flex justify-between border-t border-cb-grey pt-3 text-base">
              <dt className="font-bold text-cb-navy">Grand Total</dt>
              <dd className="font-bold text-cb-navy">
                &#8377;{grandTotal.toFixed(2)}
              </dd>
            </div>
          </dl>

          <div className="mt-5 flex flex-col gap-2.5">
            {hasUnavailableItems || isValidating ? (
              <button
                type="button"
                disabled
                className="w-full cursor-not-allowed rounded-xl bg-cb-orange/50 px-4 py-3 text-sm font-semibold text-cb-white"
              >
                {isValidating
                  ? "Validating availability..."
                  : "Remove unavailable items to continue"}
              </button>
            ) : (
              <Link
                href="/student/checkout"
                className="flex w-full items-center justify-center rounded-xl bg-cb-orange px-4 py-3 text-sm font-semibold text-cb-white shadow-xs transition-colors hover:bg-cb-orange/90"
              >
                Proceed to Checkout &rarr;
              </Link>
            )}
            <Link
              href="/student/restaurants"
              className="flex w-full items-center justify-center rounded-xl border border-cb-grey bg-cb-white px-4 py-2.5 text-xs font-semibold text-cb-navy hover:bg-cb-warm-white"
            >
              Continue Shopping
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
