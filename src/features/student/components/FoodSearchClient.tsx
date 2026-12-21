"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  searchMarketplaceFood,
  type FoodSearchFilters,
  type FoodSearchItem,
} from "@/features/student/api";
import { FoodImage } from "@/features/student/components/FoodImage";
import { useCart } from "@/features/student/context/CartContext";
import type { RestaurantRow } from "@/types/database";

interface FoodSearchClientProps {
  initialQuery?: string;
  initialCategory?: string;
  initialCuisine?: string;
  initialItems: FoodSearchItem[];
  initialTotalCount: number;
  restaurants: RestaurantRow[];
  categories: string[];
  cuisines: string[];
  initialError: string | null;
}

const PAGE_SIZE = 24;

export function FoodSearchClient({
  initialQuery = "",
  initialCategory = "All",
  initialCuisine = "All",
  initialItems,
  initialTotalCount,
  restaurants,
  categories,
  cuisines,
  initialError,
}: FoodSearchClientProps) {
  const { addItem, incrementItem, decrementItem, getItemQuantity } = useCart();

  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery);
  const [cuisine, setCuisine] = useState(initialCuisine);
  const [category, setCategory] = useState(initialCategory);
  const [restaurantId, setRestaurantId] = useState("all");
  const [priceRange, setPriceRange] =
    useState<FoodSearchFilters["priceRange"]>("all");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<FoodSearchItem[]>(initialItems);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  const isFirstRender = useRef(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    let cancelled = false;
    async function runSearch() {
      setIsLoading(true);
      setError(null);
      try {
        const res = await searchMarketplaceFood({
          query: debouncedQuery,
          cuisine,
          category,
          restaurantId,
          priceRange,
          availableOnly,
          page,
          pageSize: PAGE_SIZE,
        });
        if (!cancelled) {
          setItems(res.items);
          setTotalCount(res.totalCount);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to search food items."
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }
    void runSearch();
    return () => {
      cancelled = true;
    };
  }, [
    debouncedQuery,
    cuisine,
    category,
    restaurantId,
    priceRange,
    availableOnly,
    page,
  ]);

  function clearAllFilters() {
    setQuery("");
    setDebouncedQuery("");
    setCuisine("All");
    setCategory("All");
    setRestaurantId("all");
    setPriceRange("all");
    setAvailableOnly(false);
    setPage(1);
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/student"
            className="text-xs font-semibold text-cb-orange hover:underline"
          >
            &larr; Back to Student Dashboard
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-cb-navy">
            Explore Campus Food Catalog
          </h1>
          <p className="text-xs text-cb-navy/65">
            Search across all demo restaurants, cuisines, and categories
          </p>
        </div>
        <Link
          href="/student/restaurants"
          className="rounded-xl border border-cb-grey bg-cb-white px-4 py-2 text-xs font-semibold text-cb-navy hover:border-cb-orange"
        >
          Browse by Restaurant &rarr;
        </Link>
      </div>

      <div className="space-y-4 rounded-2xl border border-cb-grey bg-cb-white p-4">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search food name, restaurant, cuisine, or category..."
          aria-label="Search marketplace food"
          className="w-full rounded-xl border border-cb-grey bg-cb-warm-white/60 px-3.5 py-2.5 text-sm text-cb-navy outline-none transition-colors placeholder:text-cb-navy/45 focus:border-cb-orange focus:bg-cb-white"
        />

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <select
            value={cuisine}
            onChange={(e) => {
              setCuisine(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by cuisine"
            className="rounded-xl border border-cb-grey bg-cb-warm-white/60 px-3 py-2 text-xs font-medium text-cb-navy outline-none focus:border-cb-orange"
          >
            {cuisines.map((c) => (
              <option key={c} value={c}>
                {c === "All" ? "All Cuisines" : c}
              </option>
            ))}
          </select>

          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by category"
            className="rounded-xl border border-cb-grey bg-cb-warm-white/60 px-3 py-2 text-xs font-medium text-cb-navy outline-none focus:border-cb-orange"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === "All" ? "All Categories" : cat}
              </option>
            ))}
          </select>

          <select
            value={restaurantId}
            onChange={(e) => {
              setRestaurantId(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by restaurant"
            className="rounded-xl border border-cb-grey bg-cb-warm-white/60 px-3 py-2 text-xs font-medium text-cb-navy outline-none focus:border-cb-orange"
          >
            <option value="all">All Restaurants</option>
            {restaurants.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>

          <select
            value={priceRange}
            onChange={(e) => {
              setPriceRange(
                e.target.value as FoodSearchFilters["priceRange"]
              );
              setPage(1);
            }}
            aria-label="Filter by price range"
            className="rounded-xl border border-cb-grey bg-cb-warm-white/60 px-3 py-2 text-xs font-medium text-cb-navy outline-none focus:border-cb-orange"
          >
            <option value="all">Any Price</option>
            <option value="under_100">Under &#8377;100</option>
            <option value="100_180">&#8377;100 &ndash; &#8377;180</option>
            <option value="over_180">Above &#8377;180</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-cb-grey/70 pt-3">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-cb-navy">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(e) => {
                  setAvailableOnly(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 accent-cb-orange"
              />
              Available items only
            </label>
            <span className="text-xs font-semibold text-cb-navy/70">
              Showing {items.length} of {totalCount} dishes
            </span>
          </div>

          <button
            type="button"
            onClick={clearAllFilters}
            className="text-xs font-semibold text-cb-orange hover:underline"
          >
            Clear All Filters
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Unable to load dishes: {error}
        </div>
      ) : isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-32 animate-pulse rounded-2xl border border-cb-grey bg-cb-white"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-cb-grey bg-cb-white p-10 text-center">
          <p className="text-base font-bold text-cb-navy">
            No matching food items found
          </p>
          <p className="mt-1 text-xs text-cb-navy/65">
            Try adjusting your search or clearing filters.
          </p>
          <button
            type="button"
            onClick={clearAllFilters}
            className="mt-4 rounded-xl bg-cb-navy px-4 py-2 text-xs font-semibold text-cb-white"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => {
              const qty = getItemQuantity(item.id);
              const canOrder = item.is_available && item.restaurant_active;
              return (
                <div
                  key={item.id}
                  className="flex justify-between gap-3 rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs"
                >
                  <div className="flex flex-1 flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h2 className="text-sm font-bold text-cb-navy">
                          {item.name}
                        </h2>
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
                      <Link
                        href={`/student/restaurants/${item.restaurant_id}`}
                        className="mt-0.5 block text-[11px] font-semibold text-cb-orange hover:underline"
                      >
                        {item.restaurant_name}
                      </Link>
                      <p className="text-[11px] text-cb-navy/60">
                        {item.restaurant_cuisine} &middot; {item.category}
                      </p>
                      <p className="mt-1 line-clamp-2 text-xs text-cb-navy/70">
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
                          onClick={() =>
                            addItem(
                              {
                                id: item.restaurant_id,
                                name: item.restaurant_name,
                              },
                              item
                            )
                          }
                          className="rounded-xl bg-cb-orange px-3 py-1.5 text-xs font-semibold text-cb-white hover:bg-cb-orange/90"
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

          {totalPages > 1 ? (
            <div className="flex items-center justify-between rounded-2xl border border-cb-grey bg-cb-white px-4 py-3">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-xl border border-cb-grey px-3.5 py-1.5 text-xs font-semibold text-cb-navy disabled:opacity-40"
              >
                &larr; Previous
              </button>
              <span className="text-xs font-semibold text-cb-navy/75">
                Page {page} of {totalPages}
              </span>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-xl border border-cb-grey px-3.5 py-1.5 text-xs font-semibold text-cb-navy disabled:opacity-40"
              >
                Next &rarr;
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
