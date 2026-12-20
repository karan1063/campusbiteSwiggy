"use client";

import Link from "next/link";
import { useState } from "react";
import type { RestaurantRow } from "@/types/database";

interface RestaurantCardProps {
  restaurant: RestaurantRow;
  categories?: string[];
  activeDiscountBadge?: string | null;
}

export function RestaurantCard({
  restaurant,
  categories,
  activeDiscountBadge = null,
}: RestaurantCardProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = Boolean(restaurant.image_url) && !imageFailed;

  return (
    <Link
      href={`/student/restaurants/${restaurant.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-cb-grey bg-cb-white transition-all hover:border-cb-orange hover:shadow-md"
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-t-2xl bg-gradient-to-br from-cb-orange/15 via-cb-warm-white to-cb-teal/15">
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
          <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-cb-orange text-sm font-bold text-cb-white shadow-xs">
              {restaurant.name
                .replace(/^\[DEMO\]\s*/i, "")
                .slice(0, 2)
                .toUpperCase()}
            </span>
            <span className="mt-2 text-[11px] font-medium text-cb-navy/70">
              Demo Campus Kitchen
            </span>
          </div>
        )}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-cb-navy/75 via-cb-navy/15 to-transparent"
        />

        <span
          className={`absolute top-3 right-3 rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow-xs ${
            restaurant.is_active
              ? "bg-cb-teal text-cb-white"
              : "bg-cb-grey text-cb-navy"
          }`}
        >
          {restaurant.is_active ? "Active" : "Inactive"}
        </span>

        <div className="absolute right-3 bottom-2.5 left-3 flex items-center justify-between gap-2">
          <span className="rounded-md bg-cb-navy/75 px-2.5 py-0.5 text-[10px] font-semibold text-cb-white backdrop-blur-xs">
            {restaurant.cuisine ?? "Campus Kitchen"}
          </span>
          {activeDiscountBadge ? (
            <span className="rounded-md bg-cb-orange px-2.5 py-0.5 text-[10px] font-bold text-cb-white shadow-xs">
              {activeDiscountBadge}
            </span>
          ) : (
            <span className="rounded-md bg-cb-white/90 px-2 py-0.5 text-[10px] font-semibold text-cb-navy">
              Pickup &amp; Delivery
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <h3 className="text-base font-bold text-cb-navy group-hover:text-cb-orange">
            {restaurant.name}
          </h3>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-cb-navy/70">
            {restaurant.description}
          </p>
          {categories && categories.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {categories.slice(0, 3).map((cat) => (
                <span
                  key={cat}
                  className="rounded-md bg-cb-warm-white px-2 py-0.5 text-[11px] font-medium text-cb-navy/80"
                >
                  {cat}
                </span>
              ))}
            </div>
          ) : null}
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-cb-grey/70 pt-3 text-xs">
          <span className="truncate text-cb-navy/60">{restaurant.address}</span>
          <span className="shrink-0 font-semibold text-cb-orange">
            View Menu &rarr;
          </span>
        </div>
      </div>
    </Link>
  );
}
