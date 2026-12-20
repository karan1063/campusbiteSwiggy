"use client";

import { useState } from "react";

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
  className = "h-20 w-20",
}: FoodImageProps) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setFailed(true)}
        className={`${className} object-cover`}
      />
    );
  }

  return (
    <div
      className={`${className} flex flex-col items-center justify-center bg-gradient-to-br from-cb-orange/15 to-cb-warm-white p-1.5 text-center`}
    >
      <span className="text-[10px] font-bold uppercase tracking-wide text-cb-orange">
        {category.slice(0, 8)}
      </span>
    </div>
  );
}
