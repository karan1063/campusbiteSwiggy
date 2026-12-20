"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface NotificationItem {
  id: string;
  order_id: string | null;
  title: string | null;
  message: string;
  category: string;
  is_read: boolean;
  created_at: string;
}

interface AnnouncementItem {
  id: string;
  title: string;
  message: string;
  target_role: string;
  created_at: string;
}

interface NotificationPrefs {
  order_updates: boolean;
  pickup_delivery: boolean;
  subscriptions: boolean;
  offers_loyalty: boolean;
  announcements: boolean;
  channel_in_app: boolean;
  channel_email: boolean;
  channel_sms: boolean;
  channel_whatsapp: boolean;
}

interface ProviderStatus {
  channel: string;
  provider: string;
  configured: boolean;
  missingEnvVars: string[];
}

const CATEGORIES = [
  ["all", "All"],
  ["order", "Orders"],
  ["pickup", "Pickup"],
  ["delivery", "Delivery"],
  ["subscription", "Subscriptions"],
  ["loyalty", "Offers & Loyalty"],
  ["cancellation", "Cancellations"],
  ["announcement", "Announcements"],
];

export function NotificationCentreClient({ role }: { role: string }) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [category, setCategory] = useState("all");
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  const [providers, setProviders] = useState<ProviderStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);

  async function refreshNotifications(nextCat = category) {
    const res = await fetch(
      `/api/notifications?category=${encodeURIComponent(nextCat)}`,
      { cache: "no-store" }
    );
    if (!res.ok) return;
    const payload = (await res.json()) as {
      notifications?: NotificationItem[];
      unreadCount?: number;
      announcements?: AnnouncementItem[];
    };
    setNotifications(payload.notifications ?? []);
    setUnreadCount(payload.unreadCount ?? 0);
    setAnnouncements(payload.announcements ?? []);
  }

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [notifRes, prefRes] = await Promise.all([
          fetch("/api/notifications", { cache: "no-store" }),
          fetch("/api/notifications/preferences", { cache: "no-store" }),
        ]);
        if (!active) return;
        if (notifRes.ok) {
          const n = (await notifRes.json()) as {
            notifications?: NotificationItem[];
            unreadCount?: number;
            announcements?: AnnouncementItem[];
          };
          setNotifications(n.notifications ?? []);
          setUnreadCount(n.unreadCount ?? 0);
          setAnnouncements(n.announcements ?? []);
        }
        if (prefRes.ok) {
          const p = (await prefRes.json()) as {
            preferences?: NotificationPrefs;
            externalProviders?: ProviderStatus[];
          };
          setPrefs(p.preferences ?? null);
          setProviders(p.externalProviders ?? []);
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  async function handleMarkRead(id: string) {
    await fetch(`/api/notifications/${id}/read`, { method: "POST" });
    await refreshNotifications();
  }

  async function handleMarkAllRead() {
    await fetch("/api/notifications/read-all", { method: "POST" });
    await refreshNotifications();
  }

  async function handleSavePrefs(next: NotificationPrefs) {
    setSavingPrefs(true);
    setPrefs(next);
    try {
      await fetch("/api/notifications/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(next),
      });
    } finally {
      setSavingPrefs(false);
    }
  }

  const backHref =
    role === "admin"
      ? "/admin"
      : role === "restaurant"
      ? "/restaurant"
      : role === "delivery"
      ? "/delivery"
      : "/student";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href={backHref}
            className="text-xs font-semibold text-cb-orange hover:underline"
          >
            &larr; Back to Dashboard
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-cb-navy">
            Notification Centre ({unreadCount} unread)
          </h1>
        </div>
        {unreadCount > 0 ? (
          <button
            type="button"
            onClick={() => void handleMarkAllRead()}
            className="rounded-xl bg-cb-navy px-4 py-2 text-xs font-semibold text-cb-white hover:bg-cb-navy/90"
          >
            Mark All as Read
          </button>
        ) : null}
      </div>

      {announcements.length > 0 ? (
        <div className="space-y-2">
          {announcements.map((a) => (
            <div
              key={a.id}
              className="rounded-2xl border border-cb-orange/40 bg-cb-warm-white p-4"
            >
              <p className="text-xs font-bold uppercase text-cb-orange">
                Admin Announcement ({a.target_role})
              </p>
              <h2 className="mt-1 text-sm font-bold text-cb-navy">{a.title}</h2>
              <p className="mt-0.5 text-xs text-cb-navy/80">{a.message}</p>
            </div>
          ))}
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <div className="flex flex-wrap gap-1.5">
            {CATEGORIES.map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setCategory(key);
                  void refreshNotifications(key);
                }}
                className={`rounded-full border px-3 py-1 text-xs font-semibold ${
                  category === key
                    ? "border-cb-navy bg-cb-navy text-cb-white"
                    : "border-cb-grey bg-cb-white text-cb-navy/80"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="h-40 animate-pulse rounded-2xl border border-cb-grey bg-cb-white" />
          ) : notifications.length === 0 ? (
            <div className="rounded-2xl border border-cb-grey bg-cb-white p-6 text-xs text-cb-navy/70">
              No notifications in this category yet.
            </div>
          ) : (
            <div className="divide-y divide-cb-grey/70 rounded-2xl border border-cb-grey bg-cb-white">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`flex items-start justify-between gap-3 p-4 ${
                    n.is_read ? "bg-cb-white" : "bg-cb-warm-white/70"
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-cb-navy/10 px-2 py-0.5 text-[10px] font-bold uppercase text-cb-navy">
                        {n.category}
                      </span>
                      {n.title ? (
                        <span className="text-xs font-bold text-cb-navy">
                          {n.title}
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 text-xs text-cb-navy/85">{n.message}</p>
                    <p className="mt-1 text-[10px] text-cb-navy/55">
                      {new Date(n.created_at).toLocaleString("en-IN", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </p>
                  </div>
                  {!n.is_read ? (
                    <button
                      type="button"
                      onClick={() => void handleMarkRead(n.id)}
                      className="shrink-0 text-xs font-semibold text-cb-teal hover:underline"
                    >
                      Mark read
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Preferences & External Provider Status */}
        <aside className="space-y-4">
          {prefs ? (
            <div className="rounded-2xl border border-cb-grey bg-cb-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-cb-navy">
                  Notification Preferences
                </h2>
                {savingPrefs ? (
                  <span className="text-[11px] text-cb-teal">Saving...</span>
                ) : null}
              </div>
              {(
                [
                  ["order_updates", "Order Lifecycle Updates"],
                  ["pickup_delivery", "Pickup & Delivery Alerts"],
                  ["subscriptions", "Subscription Reminders"],
                  ["offers_loyalty", "Coupons & Loyalty Rewards"],
                  ["announcements", "Admin Announcements"],
                  ["channel_in_app", "In-App Realtime Channel"],
                ] as [keyof NotificationPrefs, string][]
              ).map(([field, label]) => (
                <label
                  key={field}
                  className="flex items-center justify-between text-xs text-cb-navy"
                >
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={prefs[field]}
                    onChange={(e) =>
                      void handleSavePrefs({
                        ...prefs,
                        [field]: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-cb-orange"
                  />
                </label>
              ))}
            </div>
          ) : null}

          <div className="rounded-2xl border border-cb-grey bg-cb-white p-4 space-y-2">
            <h2 className="text-sm font-bold text-cb-navy">
              External Channels Status
            </h2>
            <p className="text-[11px] text-cb-navy/65">
              In-app notifications are live. External channels require provider
              credentials and are never simulated.
            </p>
            {providers.map((p) => (
              <div
                key={p.channel}
                className="flex items-center justify-between rounded-xl bg-cb-warm-white/60 px-3 py-2 text-xs"
              >
                <span className="font-semibold text-cb-navy">{p.provider}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    p.configured
                      ? "bg-cb-teal/15 text-cb-teal"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {p.configured ? "Configured" : "Not Configured"}
                </span>
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
