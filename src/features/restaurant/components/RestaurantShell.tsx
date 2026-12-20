"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

interface RestaurantShellProps {
  ownerName: string;
  ownerEmail: string;
  children: ReactNode;
}

const SIDEBAR_LINKS = [
  { label: "Dashboard Overview", href: "/restaurant" },
  { label: "Incoming Orders", href: "/restaurant/orders" },
  { label: "Menu Management", href: "/restaurant/menu" },
  { label: "Subscriptions", href: "/restaurant/subscriptions" },
  { label: "Group Orders", href: "/restaurant/groups" },
  { label: "Offers & Coupons", href: "/restaurant/offers" },
  { label: "Prep Intelligence", href: "/restaurant/intelligence" },
  { label: "Restaurant Profile", href: "/restaurant/profile" },
];

export function RestaurantShell({
  ownerName,
  ownerEmail,
  children,
}: RestaurantShellProps) {
  const pathname = usePathname();

  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
      <aside className="h-fit rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs">
        <div className="border-b border-cb-grey pb-3">
          <span className="inline-block rounded-full bg-cb-teal/15 px-2.5 py-0.5 text-[11px] font-semibold text-cb-teal">
            Restaurant Owner
          </span>
          <p className="mt-2 truncate text-sm font-bold text-cb-navy">
            {ownerName}
          </p>
          <p className="truncate text-xs text-cb-navy/60">{ownerEmail}</p>
        </div>

        <nav className="mt-3 flex flex-row gap-1.5 overflow-x-auto lg:flex-col">
          {SIDEBAR_LINKS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`shrink-0 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-cb-orange text-cb-white"
                    : "text-cb-navy/80 hover:bg-cb-warm-white hover:text-cb-navy"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <div className="min-w-0">{children}</div>
    </div>
  );
}
