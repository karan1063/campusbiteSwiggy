"use client";

import Link from "next/link";
import { useState } from "react";
import type { RestaurantRow } from "@/types/database";

interface RestaurantCardProps {
  restaurant: RestaurantRow;
  categories?: string[];
  activeDiscountBadge?: string | null;
  matchingItemCount?: number;
  minPrice?: number | null;
  completedOrderCount?: number;
}

export function RestaurantCard({
  restaurant,
  categories,
  activeDiscountBadge = null,
  matchingItemCount,
  minPrice = null,
  completedOrderCount = 0,
}: RestaurantCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = Boolean(restaurant.image_url) && !imageFailed;

  return (
    <Link
      href={`/student/restaurants/${restaurant.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-cb-grey bg-cb-white shadow-xs transition-all hover:border-cb-orange hover:shadow-md"
    >
      {/* Compact, consistent 16:9 landscape image container */}
      <div className="relative aspect-[16/9] max-h-28 w-full overflow-hidden bg-cb-warm-white">
        {showImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={restaurant.image_url!}
            alt={restaurant.name}
            loading="lazy"
            onError={() => setImageFailed(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-cb-bg p-3 text-center">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cb-orange/15 text-xs font-bold text-cb-orange">
              {restaurant.name
                .replace(/^\[DEMO\]\s*/i, "")
                .slice(0, 2)
                .toUpperCase()}
            </span>
            <span className="mt-1 text-[10px] font-medium text-cb-muted">
              Campus Kitchen
            </span>
          </div>
        )}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-cb-navy/65 via-transparent to-transparent"
        />

        <span
          className={`absolute top-2 right-2 rounded-full px-2 py-0.5 text-[10px] font-semibold shadow-xs ${
            restaurant.is_active
              ? "bg-cb-teal text-cb-white"
              : "bg-cb-grey text-cb-navy"
          }`}
        >
          {restaurant.is_active ? "Open" : "Closed"}
        </span>

        {activeDiscountBadge ? (
          <span className="absolute bottom-2 left-2 rounded-md bg-cb-orange px-2 py-0.5 text-[10px] font-bold text-cb-white shadow-xs">
            {activeDiscountBadge}
          </span>
        ) : (
          <span className="absolute bottom-2 left-2 rounded-md bg-cb-navy/75 px-2 py-0.5 text-[10px] font-semibold text-cb-white backdrop-blur-xs">
            {restaurant.cuisine ?? "Campus Kitchen"}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between p-2.5">
        <div>
          <h3 className="line-clamp-1 text-sm font-bold text-cb-navy group-hover:text-cb-orange">
            {restaurant.name}
          </h3>
          <p className="mt-0.5 truncate text-[11px] font-medium text-cb-muted">
            {restaurant.cuisine ?? "Multi-cuisine"}
            {minPrice !== null ? ` · From ₹${Math.round(minPrice)}` : ""}
          </p>
          {completedOrderCount > 0 ? (
            <p className="mt-0.5 text-[10px] font-semibold text-cb-teal">
              Popular &middot; {completedOrderCount} completed{" "}
              {completedOrderCount === 1 ? "order" : "orders"}
            </p>
          ) : null}
          {categories && categories.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1">
              {categories.slice(0, 2).map((cat) => (
                <span
                  key={cat}
                  className="rounded-md bg-cb-warm-white px-1.5 py-0.5 text-[10px] font-medium text-cb-navy"
                >
                  {cat}
                </span>
              ))}
            </div>
          ) : null}
        </div>

        <div className="mt-2.5 flex items-center justify-between border-t border-cb-grey/70 pt-2 text-[11px]">
          <span className="truncate text-cb-teal font-semibold">
            {typeof matchingItemCount === "number"
              ? `${matchingItemCount} items ready`
              : "View Menu"}
          </span>
          <span className="shrink-0 font-bold text-cb-orange">
            Order &rarr;
          </span>
        </div>
      </div>
    </Link>
  );
}
