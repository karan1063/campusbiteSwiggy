"use client";

import Link from "next/link";
import { useState } from "react";
import type { SmartOfferItem } from "@/types/offers";

interface PromoBannerCarouselProps {
  offers: SmartOfferItem[];
  loading?: boolean;
}

const BANNER_IMAGES = [
  "/images/restaurants/spice-route.jpg",
  "/images/restaurants/pizza-corner.jpg",
  "/images/restaurants/dakshin-tiffin.jpg",
  "/images/restaurants/biryani-house.jpg",
];

function getOfferHref(offer: SmartOfferItem): string {
  if (offer.campaign_scope === "subscription") return "/student/subscriptions";
  if (offer.campaign_scope === "group_order") return "/student/groups";
  if (offer.restaurant_id) return `/student/restaurants/${offer.restaurant_id}`;
  return "/student/restaurants";
}

function getOfferBadge(offer: SmartOfferItem): string {
  if (offer.campaign_scope === "first_order") return "First Order Special";
  if (offer.campaign_scope === "subscription") return "Subscription Benefit";
  if (offer.campaign_scope === "group_order") return "Group Order Special";
  if (offer.discount_type === "free_delivery") return "Free Delivery Offer";
  if (offer.restaurant_id) return "Restaurant Discount";
  return "Student Meal Deal";
}

export function PromoBannerCarousel({
  offers,
  loading = false,
}: PromoBannerCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  if (loading) {
    return (
      <div className="h-52 animate-pulse rounded-2xl border border-cb-grey bg-cb-white" />
    );
  }

  // Neutral discovery fallback when no active offers are eligible
  if (offers.length === 0) {
    return (
      <section aria-label="Featured campus discovery">
        <div className="grid overflow-hidden rounded-2xl border border-cb-grey bg-cb-warm-white shadow-xs md:grid-cols-[1.2fr_1fr]">
          <div className="flex flex-col justify-center p-6 sm:p-8">
            <span className="inline-block w-fit rounded-full bg-cb-white px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-cb-orange border border-cb-grey">
              CampusBite Marketplace
            </span>
            <h2 className="mt-3 text-xl font-extrabold text-cb-navy sm:text-2xl">
              Fresh Campus Meals, Scheduled for Your Break
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-cb-muted sm:text-sm">
              Explore 25+ campus kitchens, pick your break pickup slot, and skip
              canteen queues with QR pickup or OTP delivery.
            </p>
            <div className="mt-5">
              <Link
                href="/student/restaurants"
                className="inline-flex items-center rounded-xl bg-cb-orange px-5 py-2.5 text-xs font-bold text-cb-white shadow-xs transition-colors hover:bg-cb-orange-hover"
              >
                Explore Restaurants &rarr;
              </Link>
            </div>
          </div>
          <div className="relative h-44 md:h-auto">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/restaurants/spice-route.jpg"
              alt="CampusBite kitchens"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </section>
    );
  }

  const safeIndex = activeIndex % offers.length;
  const offer = offers[safeIndex];
  const bannerImage = BANNER_IMAGES[safeIndex % BANNER_IMAGES.length];

  return (
    <section aria-label="Promotional offers" className="space-y-2.5">
      <div className="grid overflow-hidden rounded-2xl border border-cb-grey bg-cb-warm-white shadow-xs md:grid-cols-[1.25fr_1fr]">
        <div className="flex flex-col justify-between p-6 sm:p-8">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-cb-orange/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-cb-orange">
                {getOfferBadge(offer)}
              </span>
              <span className="rounded-lg border border-cb-orange/30 bg-cb-white px-2.5 py-0.5 font-mono text-xs font-bold text-cb-navy">
                Code: {offer.code}
              </span>
            </div>

            <h2 className="mt-3 text-xl font-extrabold leading-snug text-cb-navy sm:text-2xl">
              {offer.title}
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-cb-muted sm:text-sm">
              {offer.description || offer.reason}
            </p>
            <p className="mt-2 text-[11px] font-medium text-cb-teal">
              {offer.reason} &middot; Min order &#8377;
              {Number(offer.min_order_amount).toFixed(0)}
              {offer.max_discount_cap
                ? ` · Up to ₹${Number(offer.max_discount_cap).toFixed(0)} off`
                : ""}
              {offer.expires_at
                ? ` · Valid till ${new Date(offer.expires_at).toLocaleDateString("en-IN")}`
                : ""}
            </p>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Link
                href={getOfferHref(offer)}
                className="rounded-xl bg-cb-orange px-5 py-2.5 text-xs font-bold text-cb-white shadow-xs transition-colors hover:bg-cb-orange-hover"
              >
                Order Now &rarr;
              </Link>
              <Link
                href="/student/rewards"
                className="rounded-xl border border-cb-grey bg-cb-white px-3.5 py-2.5 text-xs font-semibold text-cb-navy transition-colors hover:border-cb-orange hover:text-cb-orange"
              >
                All Offers
              </Link>
            </div>

            {offers.length > 1 ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Previous offer"
                  onClick={() =>
                    setActiveIndex((prev) =>
                      prev === 0 ? offers.length - 1 : prev - 1
                    )
                  }
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-cb-grey bg-cb-white text-xs font-bold text-cb-navy hover:border-cb-orange"
                >
                  &larr;
                </button>
                <button
                  type="button"
                  aria-label="Next offer"
                  onClick={() =>
                    setActiveIndex((prev) => (prev + 1) % offers.length)
                  }
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-cb-grey bg-cb-white text-xs font-bold text-cb-navy hover:border-cb-orange"
                >
                  &rarr;
                </button>
              </div>
            ) : null}
          </div>
        </div>

        <div className="relative h-48 md:h-auto">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={bannerImage}
            alt={offer.restaurant_name ?? offer.title}
            className="h-full w-full object-cover"
          />
          {offer.restaurant_name ? (
            <span className="absolute right-3 bottom-3 rounded-lg bg-cb-navy/80 px-3 py-1 text-[11px] font-semibold text-cb-white backdrop-blur-xs">
              {offer.restaurant_name}
            </span>
          ) : null}
        </div>
      </div>

      {offers.length > 1 ? (
        <div className="flex justify-center gap-1.5">
          {offers.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              aria-label={`Show offer ${idx + 1}`}
              onClick={() => setActiveIndex(idx)}
              className={`h-1.5 rounded-full transition-all ${
                idx === safeIndex
                  ? "w-6 bg-cb-orange"
                  : "w-2 bg-cb-grey hover:bg-cb-orange/50"
              }`}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}
