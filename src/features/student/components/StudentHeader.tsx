"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useCart } from "@/features/student/context/CartContext";
import {
  getSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import type { NotificationRow } from "@/types/database";

interface StudentHeaderProps {
  studentId: string;
  fullName: string;
  email: string;
}

const DRAWER_NAV_ITEMS = [
  { label: "Home", href: "/student" },
  { label: "My Profile", href: "/student/profile" },
  { label: "My Orders", href: "/student/orders" },
  { label: "Offers & Rewards", href: "/student/rewards" },
  { label: "Pickup Pass", href: "/student/pickup-pass" },
  { label: "Food Preferences", href: "/student/preferences" },
  { label: "Available Pickup Slots", href: "/student/slots" },
  { label: "My Subscriptions", href: "/student/subscriptions" },
  { label: "Group Orders", href: "/student/groups" },
  { label: "Notifications", href: "/notifications" },
  { label: "Help & Support", href: "/student/support" },
];

export function StudentHeader({
  studentId,
  fullName,
  email,
}: StudentHeaderProps) {
  const pathname = usePathname();
  const { totalItems, subtotal, openDrawer } = useCart();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [isLoadingNotifs, setIsLoadingNotifs] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [campusZone, setCampusZone] = useState("Main Campus Pickup Hub");

  const loadNotifications = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications", { cache: "no-store" });
      if (!res.ok) return;
      const payload = (await res.json()) as {
        notifications?: NotificationRow[];
      };
      if (Array.isArray(payload.notifications)) {
        setNotifications(payload.notifications);
      }
    } catch {
      // Ignore transient polling errors
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function init() {
      setIsLoadingNotifs(true);
      await loadNotifications();
      if (active) setIsLoadingNotifs(false);
    }
    void init();

    const interval = setInterval(() => {
      void loadNotifications();
    }, 15000);

    let channel: ReturnType<
      ReturnType<typeof getSupabaseBrowserClient>["channel"]
    > | null = null;
    if (isSupabaseConfigured()) {
      try {
        const supabase = getSupabaseBrowserClient();
        channel = supabase
          .channel(`student-notifs-${studentId}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "notifications",
              filter: `user_id=eq.${studentId}`,
            },
            () => {
              void loadNotifications();
            }
          )
          .subscribe();
      } catch {
        // Fallback polling remains active
      }
    }

    return () => {
      active = false;
      clearInterval(interval);
      if (channel && isSupabaseConfigured()) {
        try {
          void getSupabaseBrowserClient().removeChannel(channel);
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, [studentId, loadNotifications]);

  // Close drawer on Escape key
  useEffect(() => {
    if (!drawerOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setDrawerOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  async function handleMarkAsRead(id: string) {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
    );
    await fetch(`/api/notifications/${id}/read`, { method: "POST" });
  }

  async function handleMarkAllRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    await fetch("/api/notifications/read-all", { method: "POST" });
  }

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setDrawerOpen(false);
      window.location.assign("/login");
    } finally {
      setIsLoggingOut(false);
    }
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <>
      <div className="mb-5 flex items-center justify-between gap-2 rounded-2xl border border-cb-grey bg-cb-white px-3.5 py-3 shadow-xs sm:px-5">
        {/* Left: Hamburger + Logo + Campus Location */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={drawerOpen}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-cb-grey bg-cb-white text-cb-navy transition-colors hover:border-cb-orange hover:text-cb-orange"
          >
            <svg
              className="h-5 w-5"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5"
              />
            </svg>
          </button>

          <div className="flex min-w-0 items-center gap-2.5">
            <Link href="/student" className="flex shrink-0 items-center gap-2">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cb-orange text-xs font-extrabold text-cb-white">
                CB
              </span>
              <span className="hidden text-sm font-bold text-cb-navy sm:inline">
                CampusBite
              </span>
            </Link>
            <select
              aria-label="Select campus pickup location"
              value={campusZone}
              onChange={(e) => setCampusZone(e.target.value)}
              className="max-w-[165px] truncate rounded-lg border border-cb-grey bg-cb-warm-white px-2 py-1 text-[11px] font-semibold text-cb-navy outline-none focus:border-cb-orange sm:max-w-none"
            >
              <option value="Main Campus Pickup Hub">
                Main Campus Pickup Hub
              </option>
              <option value="Hostel Zone Gate">Hostel Zone Gate</option>
              <option value="Academic Block C">Academic Block C</option>
            </select>
          </div>
        </div>

        {/* Right: Notifications + Cart + Profile Avatar */}
        <div className="flex shrink-0 items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setNotificationsOpen((prev) => !prev)}
              aria-label="Notifications"
              aria-expanded={notificationsOpen}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-cb-grey bg-cb-white text-cb-navy transition-colors hover:border-cb-orange hover:text-cb-orange"
            >
              <svg
                className="h-5 w-5"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.8}
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M14.857 17.082a23.848 23.848 0 0 0 5.454-1.31A8.967 8.967 0 0 1 18 9.75V9A6 6 0 0 0 6 9v.75a8.967 8.967 0 0 1-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 0 1-5.714 0m5.714 0a3 3 0 1 1-5.714 0"
                />
              </svg>
              {unreadCount > 0 ? (
                <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-cb-orange px-1 text-[10px] font-bold text-cb-white">
                  {unreadCount > 9 ? "9+" : unreadCount}
                </span>
              ) : null}
            </button>

            {notificationsOpen ? (
              <div className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-2xl border border-cb-grey bg-cb-white shadow-xl sm:w-96">
                <div className="flex items-center justify-between border-b border-cb-grey px-4 py-3">
                  <p className="text-xs font-bold text-cb-navy">
                    Notifications ({unreadCount} unread)
                  </p>
                  <div className="flex items-center gap-3">
                    {unreadCount > 0 ? (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-[11px] font-semibold text-cb-orange hover:underline"
                      >
                        Mark all read
                      </button>
                    ) : null}
                    <Link
                      href="/notifications"
                      onClick={() => setNotificationsOpen(false)}
                      className="text-[11px] font-semibold text-cb-navy hover:underline"
                    >
                      View all
                    </Link>
                  </div>
                </div>

                <div className="max-h-80 divide-y divide-cb-grey/60 overflow-y-auto">
                  {isLoadingNotifs && notifications.length === 0 ? (
                    <div className="p-4 text-xs text-cb-muted">
                      Loading notifications...
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="p-5 text-center text-xs text-cb-muted">
                      No notifications yet. Order updates will appear here.
                    </div>
                  ) : (
                    notifications.slice(0, 8).map((notif) => (
                      <div
                        key={notif.id}
                        className={`p-3.5 text-xs ${
                          notif.is_read ? "bg-cb-white" : "bg-cb-warm-white"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="leading-relaxed text-cb-navy">
                            {notif.message}
                          </p>
                          {!notif.is_read ? (
                            <button
                              type="button"
                              onClick={() => handleMarkAsRead(notif.id)}
                              className="shrink-0 text-[11px] font-semibold text-cb-teal hover:underline"
                            >
                              Mark read
                            </button>
                          ) : null}
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[11px] text-cb-muted">
                          <span>
                            {new Date(notif.created_at).toLocaleString(
                              "en-IN",
                              {
                                dateStyle: "short",
                                timeStyle: "short",
                              }
                            )}
                          </span>
                          {notif.order_id ? (
                            <Link
                              href={`/student/orders/${notif.order_id}`}
                              onClick={() => {
                                setNotificationsOpen(false);
                                if (!notif.is_read) {
                                  void handleMarkAsRead(notif.id);
                                }
                              }}
                              className="font-semibold text-cb-orange hover:underline"
                            >
                              Track Order &rarr;
                            </Link>
                          ) : null}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={openDrawer}
            aria-label="Open cart"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-cb-orange px-3 text-xs font-semibold text-cb-white shadow-xs transition-colors hover:bg-cb-orange-hover"
          >
            <span>Cart</span>
            <span className="rounded-full bg-cb-white/20 px-1.5 py-0.5 text-[11px] font-bold">
              {totalItems}
            </span>
            {totalItems > 0 ? (
              <span className="hidden sm:inline">
                &middot; &#8377;{subtotal.toFixed(0)}
              </span>
            ) : null}
          </button>

          <Link
            href="/student/profile"
            aria-label="My Profile"
            title={`${fullName} (${email})`}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-cb-orange/30 bg-cb-warm-white text-sm font-bold text-cb-orange transition-colors hover:bg-cb-orange hover:text-cb-white"
          >
            {fullName.charAt(0).toUpperCase()}
          </Link>
        </div>
      </div>

      {/* Hamburger Side Drawer */}
      {drawerOpen ? (
        <div
          className="fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label="Student navigation drawer"
        >
          {/* Backdrop (outside click closes) */}
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-cb-navy/40 backdrop-blur-xs"
          />

          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col justify-between border-r border-cb-grey bg-cb-white p-5 shadow-2xl">
            <div className="min-h-0 flex-1 overflow-y-auto">
              <div className="flex items-center justify-between border-b border-cb-grey pb-4">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cb-warm-white text-sm font-bold text-cb-orange">
                    {fullName.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-cb-navy">
                      {fullName}
                    </p>
                    <p className="truncate text-[11px] text-cb-muted">
                      {email}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-cb-grey text-sm font-bold text-cb-navy hover:border-cb-orange hover:text-cb-orange"
                >
                  &times;
                </button>
              </div>

              <nav className="mt-4 space-y-1" aria-label="Student drawer menu">
                {DRAWER_NAV_ITEMS.map((item) => {
                  const active =
                    item.href === "/student"
                      ? pathname === "/student"
                      : pathname === item.href ||
                        pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setDrawerOpen(false)}
                      className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                        active
                          ? "bg-cb-orange text-cb-white"
                          : "text-cb-navy hover:bg-cb-warm-white hover:text-cb-orange"
                      }`}
                    >
                      <span>{item.label}</span>
                      {item.href === "/notifications" && unreadCount > 0 ? (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            active
                              ? "bg-cb-white/25 text-cb-white"
                              : "bg-cb-orange/15 text-cb-orange"
                          }`}
                        >
                          {unreadCount}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </nav>
            </div>

            <div className="border-t border-cb-grey pt-4">
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="flex w-full items-center justify-center rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-bold text-red-600 transition-colors hover:bg-red-100 disabled:opacity-60"
              >
                {isLoggingOut ? "Logging out..." : "Logout"}
              </button>
            </div>
          </aside>
        </div>
      ) : null}
    </>
  );
}
