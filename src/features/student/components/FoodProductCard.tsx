"use client";

import Link from "next/link";
import { FoodImage } from "@/features/student/components/FoodImage";
import { useCart } from "@/features/student/context/CartContext";
import type { MenuItemRow } from "@/types/database";

const NON_VEG_REGEX =
  /\b(chicken|mutton|fish|prawn|prawns|shrimp|egg|eggs|omelette|bhurji|keema|lamb|meat|pepperoni|bacon|salami|seekh|non-veg|non veg)\b/i;

interface FoodProductCardProps {
  item: MenuItemRow;
  restaurantName: string;
  offerLabel?: string | null;
}

export function FoodProductCard({
  item,
  restaurantName,
  offerLabel = null,
}: FoodProductCardProps) {
  const { addItem, incrementItem, decrementItem, getItemQuantity } = useCart();
  const qty = getItemQuantity(item.id);
  const isNonVeg = NON_VEG_REGEX.test(
    `${item.name} ${item.description} ${item.category}`
  );

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-cb-grey bg-cb-white shadow-xs transition-all hover:border-cb-orange hover:shadow-md">
      <div className="relative aspect-[4/3] max-h-32 w-full overflow-hidden bg-cb-warm-white">
        <FoodImage
          src={item.image_url}
          alt={item.name}
          category={item.category}
          className="h-full w-full transition-transform duration-300 group-hover:scale-105"
        />

        {/* Veg / Non-Veg indicator */}
        <span
          title={isNonVeg ? "Non-Vegetarian" : "Vegetarian"}
          className="absolute top-3 left-3 flex h-5 w-5 items-center justify-center rounded-sm border bg-cb-white shadow-xs"
          style={{
            borderColor: isNonVeg ? "#DC3545" : "#168A45",
          }}
        >
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{
              backgroundColor: isNonVeg ? "#DC3545" : "#168A45",
            }}
          />
        </span>

        {offerLabel ? (
          <span className="absolute top-3 right-3 rounded-full bg-cb-orange px-2.5 py-0.5 text-[10px] font-bold text-cb-white shadow-xs">
            {offerLabel}
          </span>
        ) : (
          <span className="absolute top-3 right-3 rounded-full bg-cb-white/95 px-2.5 py-0.5 text-[10px] font-semibold text-cb-navy shadow-xs">
            {item.category}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-3">
        <div>
          <Link
            href={`/student/restaurants/${item.restaurant_id}`}
            className="text-[11px] font-semibold text-cb-teal hover:underline"
          >
            {restaurantName}
          </Link>
          <h3 className="mt-0.5 line-clamp-1 text-base font-bold text-cb-navy">
            {item.name}
          </h3>
          {item.description ? (
            <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-cb-muted">
              {item.description}
            </p>
          ) : null}
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-cb-grey/70 pt-2.5">
          <div>
            <span className="text-base font-extrabold text-cb-navy">
              &#8377;{Number(item.price).toFixed(0)}
            </span>
            {!item.is_available ? (
              <span className="ml-2 text-[10px] font-bold text-red-600">
                Sold Out
              </span>
            ) : null}
          </div>

          {!item.is_available ? (
            <span className="rounded-lg bg-cb-bg px-3 py-1.5 text-xs font-semibold text-cb-muted">
              Unavailable
            </span>
          ) : qty > 0 ? (
            <div className="flex items-center gap-2 rounded-xl border border-cb-orange bg-cb-warm-white px-2 py-1">
              <button
                type="button"
                onClick={() => decrementItem(item.id)}
                aria-label={`Decrease ${item.name} quantity`}
                className="flex h-6 w-6 items-center justify-center rounded-lg bg-cb-white text-xs font-bold text-cb-orange hover:bg-cb-orange hover:text-cb-white"
              >
                &minus;
              </button>
              <span className="min-w-4 text-center text-xs font-bold text-cb-navy">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => incrementItem(item.id)}
                aria-label={`Increase ${item.name} quantity`}
                className="flex h-6 w-6 items-center justify-center rounded-lg bg-cb-orange text-xs font-bold text-cb-white hover:bg-cb-orange-hover"
              >
                +
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() =>
                addItem({ id: item.restaurant_id, name: restaurantName }, item)
              }
              className="rounded-xl bg-cb-orange px-4 py-2 text-xs font-bold text-cb-white shadow-xs transition-colors hover:bg-cb-orange-hover"
            >
              Add to Cart
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
