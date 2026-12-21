"use client";

import { useState } from "react";
import { matchCatalogueItem } from "@/lib/food-catalogue";

interface FoodImageProps {
  src: string | null | undefined;
  alt: string;
  category: string;
  className?: string;
}

export function FoodImage({
  src,
  alt,
  category,
  className = "h-20 w-24",
}: FoodImageProps) {
  const [primaryFailed, setPrimaryFailed] = useState(false);
  const [fallbackFailed, setFallbackFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const catalogueFallback =
    !src || primaryFailed
      ? matchCatalogueItem(alt, category)?.imageUrl ?? null
      : null;

  const activeSrc =
    src && !primaryFailed
      ? src
      : catalogueFallback && !fallbackFailed
        ? catalogueFallback
        : null;

  if (activeSrc) {
    return (
      <div className={`${className} relative overflow-hidden bg-cb-warm-white`}>
        {!loaded ? (
          <div
            aria-hidden="true"
            className="absolute inset-0 animate-pulse bg-cb-grey/40"
          />
        ) : null}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={activeSrc}
          alt={alt}
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => {
            if (src && !primaryFailed && activeSrc === src) {
              setPrimaryFailed(true);
            } else {
              setFallbackFailed(true);
            }
          }}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${className} flex flex-col items-center justify-center bg-gradient-to-br from-cb-orange/15 to-cb-warm-white p-1.5 text-center`}
    >
      <span className="text-[10px] font-bold uppercase tracking-wide text-cb-orange">
        {category.slice(0, 10)}
      </span>
    </div>
  );
}
