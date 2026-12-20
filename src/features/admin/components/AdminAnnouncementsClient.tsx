"use client";

import { useEffect, useState, type FormEvent } from "react";

interface AdminAnnouncement {
  id: string;
  title: string;
  message: string;
  target_role: string;
  is_active: boolean;
  created_at: string;
}

export function AdminAnnouncementsClient() {
  const [announcements, setAnnouncements] = useState<AdminAnnouncement[]>([]);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [targetRole, setTargetRole] = useState("all");
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  async function loadAnnouncements() {
    const res = await fetch("/api/admin/announcements", { cache: "no-store" });
    if (!res.ok) return;
    const payload = (await res.json()) as {
      announcements?: AdminAnnouncement[];
    };
    setAnnouncements(payload.announcements ?? []);
  }

  useEffect(() => {
    let active = true;
    async function init() {
      const res = await fetch("/api/admin/announcements", {
        cache: "no-store",
      });
      if (!res.ok || !active) return;
      const payload = (await res.json()) as {
        announcements?: AdminAnnouncement[];
      };
      if (active) setAnnouncements(payload.announcements ?? []);
    }
    void init();
    return () => {
      active = false;
    };
  }, []);

  async function handlePublish(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, message, targetRole }),
      });
      const payload = (await res.json()) as {
        recipients_notified?: number;
        error?: string;
      };
      if (res.ok) {
        setTitle("");
        setMessage("");
        setStatusMsg(
          `Published! Notified ${payload.recipients_notified ?? 0} users in-app.`
        );
        await loadAnnouncements();
      } else {
        setStatusMsg(payload.error ?? "Failed to publish.");
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(a: AdminAnnouncement) {
    await fetch("/api/admin/announcements", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: a.id, isActive: !a.is_active }),
    });
    await loadAnnouncements();
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handlePublish}
        className="space-y-3 rounded-2xl border border-cb-grey bg-cb-white p-5"
      >
        <h2 className="text-base font-bold text-cb-navy">
          Publish Targeted Announcement
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <input
            type="text"
            required
            placeholder="Announcement title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="rounded-xl border border-cb-grey px-3 py-2 text-xs"
          />
          <select
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            className="rounded-xl border border-cb-grey px-3 py-2 text-xs font-semibold"
          >
            <option value="all">All Users</option>
            <option value="student">Students Only</option>
            <option value="restaurant">Restaurant Owners Only</option>
            <option value="delivery">Delivery Partners Only</option>
            <option value="admin">Admins Only</option>
          </select>
        </div>
        <textarea
          required
          rows={3}
          placeholder="Announcement message..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full rounded-xl border border-cb-grey px-3 py-2 text-xs"
        />
        {statusMsg ? (
          <p className="text-xs font-semibold text-cb-teal">{statusMsg}</p>
        ) : null}
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-cb-orange px-4 py-2 text-xs font-bold text-cb-white hover:bg-cb-orange/90 disabled:opacity-50"
        >
          {saving ? "Publishing..." : "Publish Announcement"}
        </button>
      </form>

      <div className="space-y-3">
        {announcements.map((a) => (
          <div
            key={a.id}
            className="flex items-start justify-between gap-4 rounded-2xl border border-cb-grey bg-cb-white p-4"
          >
            <div>
              <span className="rounded-full bg-cb-navy/10 px-2.5 py-0.5 text-[10px] font-bold uppercase text-cb-navy">
                Target: {a.target_role}
              </span>
              <h3 className="mt-1.5 text-sm font-bold text-cb-navy">
                {a.title}
              </h3>
              <p className="mt-0.5 text-xs text-cb-navy/75">{a.message}</p>
            </div>
            <button
              type="button"
              onClick={() => void handleToggle(a)}
              className="shrink-0 rounded-lg border border-cb-grey px-3 py-1 text-xs font-semibold"
            >
              {a.is_active ? "Deactivate" : "Activate"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
