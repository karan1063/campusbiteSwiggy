"use client";

import Link from "next/link";
import { useRef } from "react";

interface CategoryItem {
  name: string;
  image: string;
}

const CATEGORY_SHOWCASE: CategoryItem[] = [
  { name: "All", image: "/images/food/veg-thali.jpg" },
  { name: "Thali", image: "/images/food/gujarati-thali.jpg" },
  { name: "Burger", image: "/images/food/veg-burger.jpg" },
  { name: "Pizza", image: "/images/food/margherita-pizza.jpg" },
  { name: "Biryani", image: "/images/food/biryani.jpg" },
  { name: "Noodles", image: "/images/food/hakka-noodles.jpg" },
  { name: "Tiffin", image: "/images/food/masala-dosa.jpg" },
  { name: "Rice Bowl", image: "/images/food/protein-bowl.jpg" },
  { name: "Chaat", image: "/images/food/pani-puri.jpg" },
  { name: "Breakfast", image: "/images/food/poha-upma.jpg" },
  { name: "Dessert", image: "/images/food/brownie-cake.jpg" },
  { name: "Beverage", image: "/images/food/cold-coffee.jpg" },
];

interface CategoryCarouselProps {
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  availableCategories?: string[];
}

export function CategoryCarousel({
  selectedCategory,
  onSelectCategory,
  availableCategories,
}: CategoryCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  // Merge showcase categories with any additional DB categories
  const knownLower = new Set(CATEGORY_SHOWCASE.map((c) => c.name.toLowerCase()));
  const extraCategories: CategoryItem[] = (availableCategories ?? [])
    .filter((c) => c && !knownLower.has(c.toLowerCase()))
    .map((c) => ({ name: c, image: "/images/food/paneer-butter-masala.jpg" }));

  const items = [...CATEGORY_SHOWCASE, ...extraCategories];

  function scrollBy(offset: number) {
    scrollerRef.current?.scrollBy({ left: offset, behavior: "smooth" });
  }

  return (
    <section aria-labelledby="whats-on-mind-heading" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2
            id="whats-on-mind-heading"
            className="text-lg font-bold text-cb-navy"
          >
            What&apos;s on your mind?
          </h2>
          <p className="text-xs text-cb-muted">
            Tap a category to filter dishes below or explore the full menu
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => scrollBy(-260)}
            aria-label="Scroll categories left"
            className="hidden h-8 w-8 items-center justify-center rounded-full border border-cb-grey bg-cb-white text-xs font-bold text-cb-navy hover:border-cb-orange hover:text-cb-orange sm:inline-flex"
          >
            &larr;
          </button>
          <button
            type="button"
            onClick={() => scrollBy(260)}
            aria-label="Scroll categories right"
            className="hidden h-8 w-8 items-center justify-center rounded-full border border-cb-grey bg-cb-white text-xs font-bold text-cb-navy hover:border-cb-orange hover:text-cb-orange sm:inline-flex"
          >
            &rarr;
          </button>
          <Link
            href={
              selectedCategory !== "All"
                ? `/student/food?category=${encodeURIComponent(selectedCategory)}`
                : "/student/food"
            }
            className="text-xs font-semibold text-cb-orange hover:underline"
          >
            Explore all &rarr;
          </Link>
        </div>
      </div>

      <div
        ref={scrollerRef}
        className="flex gap-4 overflow-x-auto pb-2 scroll-smooth"
      >
        {items.map((cat) => {
          const isSelected = selectedCategory === cat.name;
          return (
            <button
              key={cat.name}
              type="button"
              onClick={() => onSelectCategory(cat.name)}
              className="group flex w-24 shrink-0 flex-col items-center gap-2 text-center sm:w-28"
            >
              <div
                className={`relative h-20 w-20 overflow-hidden rounded-full border-2 transition-all sm:h-24 sm:w-24 ${
                  isSelected
                    ? "border-cb-orange ring-4 ring-cb-orange/20"
                    : "border-cb-grey bg-cb-white group-hover:border-cb-orange"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={cat.image}
                  alt={cat.name}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              </div>
              <span
                className={`text-xs font-semibold leading-tight ${
                  isSelected
                    ? "text-cb-orange"
                    : "text-cb-navy group-hover:text-cb-orange"
                }`}
              >
                {cat.name}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
