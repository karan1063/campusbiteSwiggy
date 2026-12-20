"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { NavItem, UserRole } from "@/types";
import type { DemoSession } from "@/types/auth";

interface NavbarProps {
  session: DemoSession | null;
}

const ROLE_DASHBOARD_ITEM: Record<UserRole, NavItem> = {
  student: { label: "Student Dashboard", href: "/student", role: "student" },
  restaurant: {
    label: "Restaurant Dashboard",
    href: "/restaurant",
    role: "restaurant",
  },
  admin: { label: "Admin Dashboard", href: "/admin", role: "admin" },
  delivery: { label: "Delivery Dashboard", href: "/delivery", role: "delivery" },
};

export function Navbar({ session }: NavbarProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const navItems: NavItem[] = [{ label: "Overview", href: "/" }];
  if (session) {
    navItems.push(ROLE_DASHBOARD_ITEM[session.role]);
  } else {
    navItems.push({ label: "Demo Login", href: "/login" });
  }

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setMobileMenuOpen(false);
      window.location.assign("/login");
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <header className="sticky top-0 z-40 border-b border-cb-grey bg-cb-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5 font-semibold tracking-tight text-cb-navy"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cb-orange text-sm font-bold text-cb-white shadow-sm">
            CB
          </span>
          <div className="flex flex-col leading-none">
            <span className="text-base font-bold text-cb-navy">CampusBite</span>
            <span className="text-[11px] font-medium text-cb-muted">
              Consolidated Pickup Hub
            </span>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {navItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-cb-orange text-cb-white"
                    : "text-cb-navy/80 hover:bg-cb-warm-white hover:text-cb-navy"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          {session ? (
            <>
              <span className="rounded-full border border-cb-grey bg-cb-warm-white px-3 py-1 text-xs font-semibold capitalize text-cb-navy">
                Role: {session.role}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="rounded-lg border border-cb-grey bg-cb-white px-3 py-1.5 text-xs font-semibold text-cb-navy transition-colors hover:border-cb-orange hover:text-cb-orange disabled:opacity-60"
              >
                {isLoggingOut ? "Logging out..." : "Logout"}
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="rounded-xl bg-cb-orange px-4 py-2 text-xs font-semibold text-cb-white transition-colors hover:bg-cb-orange-hover"
            >
              Sign In
            </Link>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-label="Toggle navigation menu"
          className="inline-flex items-center justify-center rounded-lg border border-cb-grey bg-cb-white p-2 text-cb-navy hover:bg-cb-warm-white md:hidden"
        >
          <svg
            className="h-5 w-5"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.8}
            stroke="currentColor"
            aria-hidden="true"
          >
            {mobileMenuOpen ? (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18L18 6M6 6l12 12"
              />
            ) : (
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5"
              />
            )}
          </svg>
        </button>
      </div>

      {mobileMenuOpen ? (
        <nav
          className="border-t border-cb-grey bg-cb-white px-4 py-3 md:hidden"
          aria-label="Mobile navigation"
        >
          <div className="flex flex-col gap-1.5">
            {navItems.map((item) => {
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-cb-orange text-cb-white"
                      : "text-cb-navy/80 hover:bg-cb-warm-white hover:text-cb-navy"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            {session ? (
              <div className="mt-2 flex items-center justify-between border-t border-cb-grey pt-2.5">
                <span className="text-xs font-semibold capitalize text-cb-navy/80">
                  Signed in as {session.role}
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                  className="rounded-lg border border-cb-grey bg-cb-warm-white px-3 py-1.5 text-xs font-semibold text-cb-navy"
                >
                  {isLoggingOut ? "Logging out..." : "Logout"}
                </button>
              </div>
            ) : null}
          </div>
        </nav>
      ) : null}
    </header>
  );
}
