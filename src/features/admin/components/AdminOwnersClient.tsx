"use client";

import { useState, type FormEvent } from "react";

export interface AdminOwnerRecord {
  id: string;
  full_name: string;
  email: string;
  created_at: string;
  restaurants: {
    id: string;
    name: string;
    approval_status: string;
    is_active: boolean;
  }[];
}

export interface AdminOwnerRestaurantOption {
  id: string;
  name: string;
  owner_id: string | null;
  approval_status: string;
}

interface AdminOwnersClientProps {
  initialOwners: AdminOwnerRecord[];
  restaurants: AdminOwnerRestaurantOption[];
  initialError: string | null;
}

export function AdminOwnersClient({
  initialOwners,
  restaurants,
  initialError,
}: AdminOwnersClientProps) {
  const [owners, setOwners] = useState<AdminOwnerRecord[]>(initialOwners);
  const [search, setSearch] = useState("");
  const [onlyUnassigned, setOnlyUnassigned] = useState(false);
  const [selectedRestId, setSelectedRestId] = useState(restaurants[0]?.id ?? "");
  const [selectedOwnerId, setSelectedOwnerId] = useState(
    initialOwners[0]?.id ?? ""
  );
  const [loading, setLoading] = useState(false);
  const [reassigning, setReassigning] = useState(false);
  const [error, setError] = useState<string | null>(initialError);
  const [notice, setNotice] = useState<string | null>(null);

  async function refreshOwners(nextSearch = search) {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (nextSearch.trim()) params.set("search", nextSearch.trim());
      const res = await fetch(`/api/admin/owners?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        owners?: AdminOwnerRecord[];
        error?: string;
      };
      if (!res.ok) {
        setError(json.error ?? "Failed to load owners.");
        return;
      }
      setOwners(json.owners ?? []);
    } catch {
      setError("Network error while loading owners.");
    } finally {
      setLoading(false);
    }
  }

  async function handleReassign(e: FormEvent) {
    e.preventDefault();
    const rest = restaurants.find((r) => r.id === selectedRestId);
    const owner = owners.find((o) => o.id === selectedOwnerId);
    if (!rest || !owner) return;

    if (
      !window.confirm(
        `Reassign "${rest.name}" to owner "${owner.full_name}" (${owner.email})? This action is logged.`
      )
    ) {
      return;
    }

    setReassigning(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/owners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: selectedRestId,
          newOwnerId: selectedOwnerId,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Failed to reassign ownership.");
        return;
      }
      setNotice(`Ownership of ${rest.name} reassigned to ${owner.full_name}.`);
      await refreshOwners();
    } catch {
      setError("Network error while reassigning ownership.");
    } finally {
      setReassigning(false);
    }
  }

  const displayedOwners = onlyUnassigned
    ? owners.filter((o) => o.restaurants.length === 0)
    : owners;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-xs">
        <h1 className="text-xl font-bold text-cb-navy">
          Restaurant Owner Management
        </h1>
        <p className="mt-1 text-xs text-cb-navy/70">
          Inspect restaurant owner accounts, identify unassigned owners, and safely reassign kitchen ownership.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search owners by name or email..."
            className="min-w-[220px] flex-1 rounded-lg border border-cb-grey px-3 py-2 text-xs text-cb-navy focus:border-cb-orange focus:outline-none"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => void refreshOwners(search)}
            className="rounded-lg bg-cb-navy px-4 py-2 text-xs font-semibold text-cb-white"
          >
            {loading ? "Loading..." : "Search"}
          </button>
          <label className="flex items-center gap-1.5 text-xs font-semibold text-cb-navy">
            <input
              type="checkbox"
              checked={onlyUnassigned}
              onChange={(e) => setOnlyUnassigned(e.target.checked)}
            />
            Unassigned owners only
          </label>
        </div>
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

      {/* Reassign Ownership */}
      <form
        onSubmit={handleReassign}
        className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs"
      >
        <h2 className="text-sm font-bold text-cb-navy">
          Reassign Restaurant Ownership (Logged Admin Action)
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <select
            value={selectedRestId}
            onChange={(e) => setSelectedRestId(e.target.value)}
            className="rounded-lg border border-cb-grey px-3 py-2 text-xs text-cb-navy"
          >
            {restaurants.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <select
            value={selectedOwnerId}
            onChange={(e) => setSelectedOwnerId(e.target.value)}
            className="rounded-lg border border-cb-grey px-3 py-2 text-xs text-cb-navy"
          >
            {owners.map((o) => (
              <option key={o.id} value={o.id}>
                {o.full_name} ({o.email})
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={reassigning || !selectedRestId || !selectedOwnerId}
            className="rounded-lg bg-cb-orange px-4 py-2 text-xs font-semibold text-cb-white hover:bg-cb-orange/90 disabled:opacity-50"
          >
            {reassigning ? "Reassigning..." : "Reassign Ownership"}
          </button>
        </div>
      </form>

      {/* Owner List */}
      <div className="grid gap-3">
        {displayedOwners.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-cb-grey bg-cb-white p-8 text-center text-sm text-cb-navy/70">
            No matching restaurant owner accounts found.
          </div>
        ) : (
          displayedOwners.map((owner) => (
            <div
              key={owner.id}
              className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-cb-navy">
                    {owner.full_name}
                  </h3>
                  <p className="text-xs text-cb-navy/70">{owner.email}</p>
                </div>
                <span
                  className={`rounded-full px-3 py-0.5 text-[11px] font-semibold ${
                    owner.restaurants.length === 0
                      ? "bg-amber-100 text-amber-800"
                      : "bg-cb-teal/15 text-cb-teal"
                  }`}
                >
                  {owner.restaurants.length === 0
                    ? "Unassigned (0 kitchens)"
                    : `${owner.restaurants.length} Assigned Kitchen(s)`}
                </span>
              </div>

              {owner.restaurants.length > 0 ? (
                <div className="mt-3 flex flex-wrap gap-2">
                  {owner.restaurants.map((r) => (
                    <span
                      key={r.id}
                      className="rounded-lg border border-cb-grey bg-cb-warm-white px-2.5 py-1 text-xs font-medium text-cb-navy"
                    >
                      {r.name} ({r.approval_status})
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
