"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "@/features/student/context/CartContext";

export function CartDrawer() {
  const pathname = usePathname();
  const {
    cart,
    totalItems,
    subtotal,
    isDrawerOpen,
    openDrawer,
    closeDrawer,
    incrementItem,
    decrementItem,
    removeItem,
    clearCart,
    pendingConflict,
    dismissConflict,
    confirmReplaceCart,
  } = useCart();

  const hideFloatingBar =
    totalItems === 0 ||
    isDrawerOpen ||
    pathname === "/student/cart" ||
    pathname === "/student/checkout";

  return (
    <>
      {!hideFloatingBar ? (
        <div className="fixed right-4 bottom-4 left-4 z-40 sm:left-auto sm:right-6 sm:bottom-6 sm:w-auto">
          <div className="flex items-center justify-between gap-4 rounded-2xl border border-cb-orange/30 bg-cb-navy px-4 py-3 text-cb-white shadow-xl">
            <div className="min-w-0">
              <p className="text-xs font-bold text-cb-white">
                {totalItems} {totalItems === 1 ? "item" : "items"} &middot;{" "}
                <span className="text-cb-orange">
                  &#8377;{subtotal.toFixed(0)}
                </span>
              </p>
              {cart.restaurantName ? (
                <p className="max-w-44 truncate text-[11px] text-cb-white/70">
                  {cart.restaurantName}
                </p>
              ) : null}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={openDrawer}
                className="rounded-xl bg-cb-orange px-3.5 py-2 text-xs font-semibold text-cb-white shadow-xs transition-colors hover:bg-cb-orange/90"
              >
                View Cart &rarr;
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {pendingConflict ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cart-conflict-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-cb-navy/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-xl">
            <h3
              id="cart-conflict-title"
              className="text-lg font-bold text-cb-navy"
            >
              Replace existing cart?
            </h3>
            <p className="mt-2 text-sm text-cb-navy/75">
              Your cart currently has items from{" "}
              <span className="font-semibold text-cb-navy">
                {cart.restaurantName}
              </span>
              . Orders are consolidated per restaurant. Replace your cart with{" "}
              <span className="font-semibold text-cb-navy">
                {pendingConflict.item.name}
              </span>{" "}
              from{" "}
              <span className="font-semibold text-cb-navy">
                {pendingConflict.restaurant.name}
              </span>
              ?
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={dismissConflict}
                className="rounded-xl border border-cb-grey bg-cb-white px-4 py-2 text-sm font-semibold text-cb-navy hover:bg-cb-warm-white"
              >
                Keep Current Cart
              </button>
              <button
                type="button"
                onClick={confirmReplaceCart}
                className="rounded-xl bg-cb-orange px-4 py-2 text-sm font-semibold text-cb-white hover:bg-cb-orange/90"
              >
                Clear &amp; Add Item
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {isDrawerOpen ? (
        <div className="fixed inset-0 z-50 flex justify-end bg-cb-navy/40 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Your Cart"
            className="flex h-full w-full max-w-md flex-col bg-cb-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-cb-grey px-5 py-4">
              <div>
                <h2 className="text-lg font-bold text-cb-navy">
                  Your Cart ({totalItems})
                </h2>
                {cart.restaurantName ? (
                  <p className="text-xs font-medium text-cb-navy/65">
                    From {cart.restaurantName}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={closeDrawer}
                className="rounded-lg border border-cb-grey px-2.5 py-1.5 text-xs font-semibold text-cb-navy hover:bg-cb-warm-white"
              >
                Close
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {cart.items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-cb-warm-white text-cb-orange">
                    <svg
                      className="h-6 w-6"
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
                  <p className="mt-3 text-sm font-semibold text-cb-navy">
                    Your cart is empty
                  </p>
                  <p className="mt-1 text-xs text-cb-navy/65">
                    Browse demo restaurants to add meals for campus pickup.
                  </p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {cart.items.map((item) => (
                    <li
                      key={item.menuItemId}
                      className="rounded-xl border border-cb-grey bg-cb-warm-white/50 p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-cb-navy">
                            {item.name}
                          </p>
                          <p className="text-xs text-cb-navy/65">
                            &#8377;{item.unitPrice.toFixed(2)} &middot;{" "}
                            {item.category}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.menuItemId)}
                          className="text-xs font-medium text-red-600 hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-lg border border-cb-grey bg-cb-white">
                          <button
                            type="button"
                            onClick={() => decrementItem(item.menuItemId)}
                            aria-label={`Decrease ${item.name} quantity`}
                            className="px-2.5 py-1 text-sm font-bold text-cb-navy hover:bg-cb-warm-white"
                          >
                            &minus;
                          </button>
                          <span className="min-w-8 text-center text-xs font-semibold text-cb-navy">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => incrementItem(item.menuItemId)}
                            aria-label={`Increase ${item.name} quantity`}
                            className="px-2.5 py-1 text-sm font-bold text-cb-navy hover:bg-cb-warm-white"
                          >
                            +
                          </button>
                        </div>
                        <span className="text-sm font-bold text-cb-navy">
                          &#8377;{(item.unitPrice * item.quantity).toFixed(2)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {cart.items.length > 0 ? (
              <div className="border-t border-cb-grey bg-cb-warm-white/60 p-5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-cb-navy/75">Subtotal</span>
                  <span className="text-lg font-bold text-cb-navy">
                    &#8377;{subtotal.toFixed(2)}
                  </span>
                </div>
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={clearCart}
                    className="rounded-xl border border-cb-grey bg-cb-white px-3 py-2.5 text-xs font-semibold text-cb-navy hover:bg-cb-warm-white"
                  >
                    Clear
                  </button>
                  <Link
                    href="/student/cart"
                    onClick={closeDrawer}
                    className="flex items-center justify-center rounded-xl border border-cb-grey bg-cb-white px-3.5 py-2.5 text-xs font-semibold text-cb-navy hover:bg-cb-warm-white"
                  >
                    View Cart
                  </Link>
                  <Link
                    href="/student/checkout"
                    onClick={closeDrawer}
                    className="flex flex-1 items-center justify-center rounded-xl bg-cb-orange px-4 py-2.5 text-xs font-semibold text-cb-white hover:bg-cb-orange/90"
                  >
                    Checkout &rarr;
                  </Link>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
