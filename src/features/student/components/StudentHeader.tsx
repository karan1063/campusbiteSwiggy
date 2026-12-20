"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type FormEvent } from "react";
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

export function StudentHeader({
  studentId,
  fullName,
  email,
}: StudentHeaderProps) {
  const router = useRouter();
  const { totalItems, subtotal, openDrawer } = useCart();
  const [searchQuery, setSearchQuery] = useState("");
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [isLoadingNotifs, setIsLoadingNotifs] = useState(false);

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

    // Reliable polling fallback every 15 seconds
    const interval = setInterval(() => {
      void loadNotifications();
    }, 15000);

    // Optional Supabase Realtime subscription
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

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed) {
      router.push(`/student/food?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/student/food");
    }
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-cb-grey bg-cb-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cb-orange/15 text-sm font-bold text-cb-orange">
          {fullName.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-cb-navy">{fullName}</p>
          <p className="truncate text-xs text-cb-navy/60">{email}</p>
        </div>
      </div>

      <form
        onSubmit={handleSearch}
        className="flex w-full flex-1 items-center gap-2 sm:max-w-sm"
      >
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search dishes, cuisines, or restaurants..."
          aria-label="Search dishes and restaurants"
          className="w-full rounded-xl border border-cb-grey bg-cb-warm-white/60 px-3.5 py-2 text-sm text-cb-navy outline-none transition-colors placeholder:text-cb-navy/45 focus:border-cb-orange focus:bg-cb-white"
        />
        <button
          type="submit"
          className="shrink-0 rounded-xl bg-cb-navy px-3.5 py-2 text-xs font-semibold text-cb-white transition-colors hover:bg-cb-navy/90"
        >
          Search
        </button>
      </form>

      <div className="flex items-center justify-end gap-2">
        <Link
          href="/student/rewards"
          className="inline-flex h-10 items-center rounded-xl border border-cb-navy/25 bg-cb-warm-white px-3 text-xs font-semibold text-cb-navy transition-colors hover:border-cb-orange hover:text-cb-orange"
        >
          Offers &amp; Rewards
        </Link>
        <Link
          href="/student/preferences"
          className="inline-flex h-10 items-center rounded-xl border border-cb-orange/40 bg-cb-orange/10 px-3 text-xs font-semibold text-cb-orange transition-colors hover:bg-cb-orange hover:text-cb-white"
        >
          Food Prefs
        </Link>
        <Link
          href="/student/pickup-pass"
          className="inline-flex h-10 items-center rounded-xl border border-cb-teal/40 bg-cb-teal/10 px-3 text-xs font-semibold text-cb-teal transition-colors hover:bg-cb-teal hover:text-cb-white"
        >
          Pickup Pass
        </Link>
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
                {unreadCount > 0 ? (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="text-[11px] font-semibold text-cb-orange hover:underline"
                  >
                    Mark all as read
                  </button>
                ) : null}
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-cb-grey/60">
                {isLoadingNotifs && notifications.length === 0 ? (
                  <div className="p-4 text-xs text-cb-navy/60">
                    Loading notifications...
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="p-5 text-center text-xs text-cb-navy/65">
                    No notifications yet. Order updates will appear here.
                  </div>
                ) : (
                  notifications.map((notif) => (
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
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-cb-navy/55">
                        <span>
                          {new Date(notif.created_at).toLocaleString("en-IN", {
                            dateStyle: "short",
                            timeStyle: "short",
                          })}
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
          className="inline-flex items-center gap-2 rounded-xl bg-cb-orange px-3.5 py-2 text-xs font-semibold text-cb-white shadow-xs transition-colors hover:bg-cb-orange/90"
        >
          <span>Cart</span>
          <span className="rounded-full bg-cb-white/20 px-2 py-0.5 font-bold">
            {totalItems}
          </span>
          {totalItems > 0 ? (
            <span className="hidden sm:inline">
              &middot; &#8377;{subtotal.toFixed(0)}
            </span>
          ) : null}
        </button>
      </div>
    </div>
  );
}
