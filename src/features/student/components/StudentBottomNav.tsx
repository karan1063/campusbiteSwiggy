"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const BOTTOM_NAV_ITEMS = [
  { label: "Home", href: "/student", exact: true },
  { label: "Orders", href: "/student/orders", exact: false },
  { label: "Subscriptions", href: "/student/subscriptions", exact: false },
  { label: "Profile", href: "/student/profile", exact: false },
];

export function StudentBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-cb-grey bg-cb-white/95 backdrop-blur md:hidden"
    >
      <div className="grid grid-cols-4">
        {BOTTOM_NAV_ITEMS.map((item) => {
          const isActive = item.exact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-semibold transition-colors ${
                isActive
                  ? "text-cb-orange"
                  : "text-cb-muted hover:text-cb-navy"
              }`}
            >
              <span
                className={`h-1 w-6 rounded-full transition-colors ${
                  isActive ? "bg-cb-orange" : "bg-transparent"
                }`}
              />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
