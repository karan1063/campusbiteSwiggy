"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

interface AdminShellProps {
  adminName: string;
  adminEmail: string;
  children: ReactNode;
}

const ADMIN_NAV_LINKS = [
  { label: "Overview", href: "/admin" },
  { label: "Restaurants", href: "/admin/restaurants" },
  { label: "Students", href: "/admin/students" },
  { label: "Restaurant Owners", href: "/admin/owners" },
  { label: "Orders", href: "/admin/orders" },
  { label: "Subscriptions", href: "/admin/subscriptions" },
  { label: "Group Orders", href: "/admin/groups" },
  { label: "Pickup Hub", href: "/admin/pickup-hub" },
  { label: "Offers & Loyalty", href: "/admin/offers" },
  { label: "Finance & Ledger", href: "/admin/finance" },
  { label: "Announcements", href: "/admin/announcements" },
  { label: "Intelligence", href: "/admin/intelligence" },
  { label: "Analytics", href: "/admin/analytics" },
  { label: "Activity Logs", href: "/admin/logs" },
];

export function AdminShell({
  adminName,
  adminEmail,
  children,
}: AdminShellProps) {
  const pathname = usePathname();

  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
      <aside className="h-fit rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs">
        <div className="border-b border-cb-grey pb-3">
          <span className="inline-block rounded-full bg-cb-navy/10 px-2.5 py-0.5 text-[11px] font-semibold text-cb-navy">
            Platform Admin
          </span>
          <p className="mt-2 truncate text-sm font-bold text-cb-navy">
            {adminName}
          </p>
          <p className="truncate text-xs text-cb-navy/60">{adminEmail}</p>
        </div>

        <nav className="mt-3 flex flex-row gap-1.5 overflow-x-auto lg:flex-col">
          {ADMIN_NAV_LINKS.map((item) => {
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
