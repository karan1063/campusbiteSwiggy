"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { RestaurantCard } from "@/features/student/components/RestaurantCard";
import type { RestaurantRow } from "@/types/database";

interface RestaurantListClientProps {
  initialQuery?: string;
  initialCuisine?: string;
  initialRestaurants: RestaurantRow[];
  initialCategoryMap: Record<string, string[]>;
  initialError: string | null;
}

const PAGE_SIZE = 12;

export function RestaurantListClient({
  initialQuery = "",
  initialCuisine = "All",
  initialRestaurants,
  initialCategoryMap,
  initialError,
}: RestaurantListClientProps) {
  const [restaurants] = useState<RestaurantRow[]>(initialRestaurants);
  const [categoryMap] = useState<Record<string, string[]>>(initialCategoryMap);
  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedCuisine, setSelectedCuisine] = useState(initialCuisine);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [sortBy, setSortBy] = useState<"name_asc" | "name_desc" | "cuisine">(
    "name_asc"
  );
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const error = initialError;

  const availableCuisines = useMemo(() => {
    const set = new Set<string>();
    for (const r of restaurants) {
      set.add(r.cuisine ?? "Indian");
    }
    return ["All", ...Array.from(set).sort()];
  }, [restaurants]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>();
    for (const cats of Object.values(categoryMap)) {
      for (const c of cats) {
        set.add(c);
      }
    }
    return ["All", ...Array.from(set).sort()];
  }, [categoryMap]);

  const filteredRestaurants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = restaurants.filter((restaurant) => {
      const matchesName =
        !q ||
        restaurant.name.toLowerCase().includes(q) ||
        restaurant.description.toLowerCase().includes(q) ||
        (restaurant.cuisine ?? "").toLowerCase().includes(q);
      const matchesCuisine =
        selectedCuisine === "All" ||
        (restaurant.cuisine ?? "Indian") === selectedCuisine;
      const cats = categoryMap[restaurant.id] ?? [];
      const matchesCategory =
        selectedCategory === "All" || cats.includes(selectedCategory);
      return matchesName && matchesCuisine && matchesCategory;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "name_desc") return b.name.localeCompare(a.name);
      if (sortBy === "cuisine") {
        return (a.cuisine ?? "").localeCompare(b.cuisine ?? "");
      }
      return a.name.localeCompare(b.name);
    });
  }, [
    restaurants,
    searchQuery,
    selectedCuisine,
    selectedCategory,
    sortBy,
    categoryMap,
  ]);

  const paginatedRestaurants = filteredRestaurants.slice(0, visibleCount);
  const hasMore = visibleCount < filteredRestaurants.length;

  function resetAll() {
    setSearchQuery("");
    setSelectedCuisine("All");
    setSelectedCategory("All");
    setSortBy("name_asc");
    setVisibleCount(PAGE_SIZE);
  }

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
            Browse Campus Restaurants ({filteredRestaurants.length})
          </h1>
          <p className="text-xs text-cb-navy/65">
            Demo campus kitchens available for consolidated pickup ordering
          </p>
        </div>
        <Link
          href="/student/food"
          className="rounded-xl bg-cb-orange px-4 py-2 text-xs font-semibold text-cb-white hover:bg-cb-orange/90"
        >
          Search All Dishes &rarr;
        </Link>
      </div>

      <div className="space-y-3 rounded-2xl border border-cb-grey bg-cb-white p-4">
        <div className="grid gap-3 sm:grid-cols-4">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            placeholder="Search restaurants or cuisines..."
            aria-label="Filter restaurants by name"
            className="rounded-xl border border-cb-grey bg-cb-warm-white/60 px-3.5 py-2 text-sm text-cb-navy outline-none transition-colors placeholder:text-cb-navy/45 focus:border-cb-orange focus:bg-cb-white sm:col-span-2"
          />

          <select
            value={selectedCuisine}
            onChange={(e) => {
              setSelectedCuisine(e.target.value);
              setVisibleCount(PAGE_SIZE);
            }}
            aria-label="Filter by cuisine"
            className="rounded-xl border border-cb-grey bg-cb-warm-white/60 px-3 py-2 text-xs font-medium text-cb-navy outline-none focus:border-cb-orange"
          >
            {availableCuisines.map((c) => (
              <option key={c} value={c}>
                {c === "All" ? "All Cuisines" : c}
              </option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) =>
              setSortBy(e.target.value as "name_asc" | "name_desc" | "cuisine")
            }
            aria-label="Sort restaurants"
            className="rounded-xl border border-cb-grey bg-cb-warm-white/60 px-3 py-2 text-xs font-medium text-cb-navy outline-none focus:border-cb-orange"
          >
            <option value="name_asc">Sort: Name (A&ndash;Z)</option>
            <option value="name_desc">Sort: Name (Z&ndash;A)</option>
            <option value="cuisine">Sort: Cuisine</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {availableCategories.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                onClick={() => {
                  setSelectedCategory(category);
                  setVisibleCount(PAGE_SIZE);
                }}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-cb-orange text-cb-white"
                    : "border border-cb-grey bg-cb-warm-white/60 text-cb-navy/80 hover:border-cb-orange"
                }`}
              >
                {category}
              </button>
            );
          })}
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          Unable to load restaurants: {error}
        </div>
      ) : filteredRestaurants.length === 0 ? (
        <div className="rounded-2xl border border-cb-grey bg-cb-white p-8 text-center">
          <p className="text-sm font-semibold text-cb-navy">
            No matching restaurants found
          </p>
          <p className="mt-1 text-xs text-cb-navy/65">
            Try clearing your search or selecting &ldquo;All&rdquo; filters.
          </p>
          <button
            type="button"
            onClick={resetAll}
            className="mt-4 rounded-xl bg-cb-navy px-4 py-2 text-xs font-semibold text-cb-white"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {paginatedRestaurants.map((restaurant) => (
              <RestaurantCard
                key={restaurant.id}
                restaurant={restaurant}
                categories={categoryMap[restaurant.id]}
              />
            ))}
          </div>

          {hasMore ? (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="rounded-xl border border-cb-grey bg-cb-white px-6 py-2.5 text-xs font-semibold text-cb-navy shadow-xs transition-colors hover:border-cb-orange hover:text-cb-orange"
              >
                Load More Restaurants ({filteredRestaurants.length - visibleCount}{" "}
                remaining)
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
