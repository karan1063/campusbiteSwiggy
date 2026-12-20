"use client";

import { useState, type FormEvent } from "react";

export interface AdminRestaurantItem {
  id: string;
  name: string;
  description: string;
  address: string;
  cuisine: string | null;
  is_active: boolean;
  approval_status: "pending" | "approved" | "rejected" | "suspended";
  rejection_reason: string | null;
  suspended_reason: string | null;
  owner_id: string | null;
  owner_name: string | null;
  owner_email: string | null;
  menu_count: number;
  available_menu_count: number;
  order_count: number;
  total_revenue: number;
}

interface AdminRestaurantsClientProps {
  initialTotal: number;
  initialItems: AdminRestaurantItem[];
  initialError: string | null;
}

const APPROVAL_BADGE: Record<string, string> = {
  pending: "bg-cb-orange/15 text-cb-orange",
  approved: "bg-cb-teal/15 text-cb-teal",
  rejected: "bg-red-100 text-red-700",
  suspended: "bg-amber-100 text-amber-800",
};

const PAGE_SIZE = 10;

export function AdminRestaurantsClient({
  initialTotal,
  initialItems,
  initialError,
}: AdminRestaurantsClientProps) {
  const [items, setItems] = useState<AdminRestaurantItem[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [search, setSearch] = useState("");
  const [approvalStatus, setApprovalStatus] = useState("");
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(null);

  async function loadPage(
    nextOffset = offset,
    nextSearch = search,
    nextStatus = approvalStatus
  ) {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (nextSearch.trim()) params.set("search", nextSearch.trim());
      if (nextStatus) params.set("approvalStatus", nextStatus);
      params.set("limit", String(PAGE_SIZE));
      params.set("offset", String(nextOffset));

      const res = await fetch(`/api/admin/restaurants?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        result?: { total: number; items: AdminRestaurantItem[] };
        error?: string;
      };
      if (!res.ok || !json.result) {
        setError(json.error ?? "Failed to load restaurants.");
        return;
      }
      setTotal(json.result.total);
      setItems(json.result.items);
      setOffset(nextOffset);
    } catch {
      setError("Network error while loading restaurants.");
    } finally {
      setLoading(false);
    }
  }

  function handleFilterSubmit(e: FormEvent) {
    e.preventDefault();
    void loadPage(0, search, approvalStatus);
  }

  async function handleAction(
    rest: AdminRestaurantItem,
    action: "approve" | "reject" | "suspend" | "reactivate"
  ) {
    let reason: string | undefined;
    if (action === "reject" || action === "suspend") {
      const promptText =
        action === "reject"
          ? `Enter rejection reason for ${rest.name}:`
          : `Enter suspension reason for ${rest.name}:`;
      const input = window.prompt(promptText);
      if (!input || !input.trim()) return;
      reason = input.trim();
    } else if (
      !window.confirm(`Confirm ${action} for ${rest.name}?`)
    ) {
      return;
    }

    setBusyId(rest.id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/restaurants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurantId: rest.id, action, reason }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? `Failed to ${action} restaurant.`);
        return;
      }
      setNotice(`${rest.name} updated (${action}).`);
      await loadPage(offset, search, approvalStatus);
    } catch {
      setError("Network error while updating restaurant.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-xs">
        <h1 className="text-xl font-bold text-cb-navy">
          Restaurant Management
        </h1>
        <p className="mt-1 text-xs text-cb-navy/70">
          Approve pending applications, suspend or reactivate kitchens, and review menu &amp; order summaries.
        </p>

        <form
          onSubmit={handleFilterSubmit}
          className="mt-4 flex flex-wrap items-center gap-2"
        >
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by restaurant or cuisine..."
            className="min-w-[220px] flex-1 rounded-lg border border-cb-grey px-3 py-2 text-xs text-cb-navy focus:border-cb-orange focus:outline-none"
          />
          <select
            value={approvalStatus}
            onChange={(e) => {
              setApprovalStatus(e.target.value);
              void loadPage(0, search, e.target.value);
            }}
            className="rounded-lg border border-cb-grey px-3 py-2 text-xs text-cb-navy"
          >
            <option value="">All Approval States</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="suspended">Suspended</option>
            <option value="rejected">Rejected</option>
          </select>
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-cb-orange px-4 py-2 text-xs font-semibold text-cb-white hover:bg-cb-orange/90 disabled:opacity-50"
          >
            {loading ? "Loading..." : "Search"}
          </button>
        </form>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}
      {notice ? (
        <div className="rounded-xl border border-cb-teal/40 bg-cb-teal/10 px-4 py-3 text-sm text-cb-navy">
          {notice}
        </div>
      ) : null}

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-cb-grey bg-cb-white p-8 text-center text-sm text-cb-navy/70">
            No restaurants match your filter.
          </div>
        ) : (
          items.map((r) => (
            <div
              key={r.id}
              className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-base font-bold text-cb-navy">
                      {r.name}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                        APPROVAL_BADGE[r.approval_status] ?? "bg-cb-grey text-cb-navy"
                      }`}
                    >
                      {r.approval_status}
                    </span>
                    <span className="text-[11px] font-medium text-cb-navy/65">
                      {r.is_active ? "Accepting Orders" : "Inactive"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-cb-navy/75">
                    {r.cuisine ?? "General"} · {r.address}
                  </p>
                  <p className="mt-1 text-xs text-cb-navy/70">
                    Owner:{" "}
                    <span className="font-semibold text-cb-navy">
                      {r.owner_name ?? "Unassigned"}
                    </span>{" "}
                    {r.owner_email ? `(${r.owner_email})` : ""}
                  </p>
                  {r.suspended_reason ? (
                    <p className="mt-1 text-xs text-amber-700">
                      Suspended: {r.suspended_reason}
                    </p>
                  ) : null}
                  {r.rejection_reason ? (
                    <p className="mt-1 text-xs text-red-600">
                      Rejected: {r.rejection_reason}
                    </p>
                  ) : null}
                </div>

                <div className="text-right text-xs text-cb-navy">
                  <p className="font-semibold">
                    Menu: {r.available_menu_count}/{r.menu_count} available
                  </p>
                  <p className="mt-0.5 text-cb-navy/75">
                    Orders: {r.order_count} · Simulated Rev: ₹
                    {Number(r.total_revenue).toFixed(2)}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {r.approval_status === "pending" ? (
                  <>
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => void handleAction(r, "approve")}
                      className="rounded-lg bg-cb-teal px-3.5 py-1.5 text-xs font-semibold text-cb-white hover:bg-cb-teal/90 disabled:opacity-50"
                    >
                      Approve &amp; Activate
                    </button>
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => void handleAction(r, "reject")}
                      className="rounded-lg border border-red-200 px-3.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      Reject
                    </button>
                  </>
                ) : null}

                {r.approval_status === "approved" ? (
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => void handleAction(r, "suspend")}
                    className="rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                  >
                    Suspend Restaurant
                  </button>
                ) : null}

                {r.approval_status === "suspended" ||
                r.approval_status === "rejected" ? (
                  <button
                    type="button"
                    disabled={busyId === r.id}
                    onClick={() => void handleAction(r, "reactivate")}
                    className="rounded-lg bg-cb-teal px-3.5 py-1.5 text-xs font-semibold text-cb-white hover:bg-cb-teal/90 disabled:opacity-50"
                  >
                    Reactivate Restaurant
                  </button>
                ) : null}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between text-xs text-cb-navy/75">
        <span>
          Showing {items.length} of {total} restaurants
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={offset === 0 || loading}
            onClick={() =>
              void loadPage(Math.max(0, offset - PAGE_SIZE), search, approvalStatus)
            }
            className="rounded-lg border border-cb-grey bg-cb-white px-3 py-1.5 font-semibold text-cb-navy disabled:opacity-40"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={offset + PAGE_SIZE >= total || loading}
            onClick={() =>
              void loadPage(offset + PAGE_SIZE, search, approvalStatus)
            }
            className="rounded-lg border border-cb-grey bg-cb-white px-3 py-1.5 font-semibold text-cb-navy disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
