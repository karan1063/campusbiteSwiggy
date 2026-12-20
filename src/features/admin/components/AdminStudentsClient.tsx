"use client";

import { useState, type FormEvent } from "react";

export interface AdminStudentItem {
  id: string;
  full_name: string;
  email: string;
  created_at: string;
  order_count: number;
  total_spent: number;
  active_subscriptions: number;
  group_participations: number;
}

interface AdminStudentsClientProps {
  initialTotal: number;
  initialItems: AdminStudentItem[];
  initialError: string | null;
}

const PAGE_SIZE = 20;

export function AdminStudentsClient({
  initialTotal,
  initialItems,
  initialError,
}: AdminStudentsClientProps) {
  const [items, setItems] = useState<AdminStudentItem[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  async function loadPage(nextOffset = offset, nextSearch = search) {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (nextSearch.trim()) params.set("search", nextSearch.trim());
      params.set("limit", String(PAGE_SIZE));
      params.set("offset", String(nextOffset));

      const res = await fetch(`/api/admin/students?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        result?: { total: number; items: AdminStudentItem[] };
        error?: string;
      };
      if (!res.ok || !json.result) {
        setError(json.error ?? "Failed to load students.");
        return;
      }
      setTotal(json.result.total);
      setItems(json.result.items);
      setOffset(nextOffset);
    } catch {
      setError("Network error while loading students.");
    } finally {
      setLoading(false);
    }
  }

  function handleSearch(e: FormEvent) {
    e.preventDefault();
    void loadPage(0, search);
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-xs">
        <h1 className="text-xl font-bold text-cb-navy">Student Management</h1>
        <p className="mt-1 text-xs text-cb-navy/70">
          Inspect registered student accounts, order summaries, active subscriptions, and group participation.
        </p>

        <form onSubmit={handleSearch} className="mt-4 flex gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by student name or email..."
            className="flex-1 rounded-lg border border-cb-grey px-3 py-2 text-xs text-cb-navy focus:border-cb-orange focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-cb-orange px-4 py-2 text-xs font-semibold text-cb-white hover:bg-cb-orange/90 disabled:opacity-50"
          >
            {loading ? "Searching..." : "Search"}
          </button>
        </form>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs">
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-cb-navy/70">
            No students found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-cb-grey text-cb-navy/60">
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Orders</th>
                  <th className="py-2 pr-3">Simulated Spend</th>
                  <th className="py-2 pr-3">Active Subs</th>
                  <th className="py-2">Groups</th>
                </tr>
              </thead>
              <tbody>
                {items.map((st) => (
                  <tr key={st.id} className="border-b border-cb-grey/60">
                    <td className="py-2.5 pr-3 font-semibold text-cb-navy">
                      {st.full_name}
                    </td>
                    <td className="py-2.5 pr-3 text-cb-navy/80">{st.email}</td>
                    <td className="py-2.5 pr-3 text-cb-navy">
                      {st.order_count}
                    </td>
                    <td className="py-2.5 pr-3 font-semibold text-cb-navy">
                      ₹{Number(st.total_spent).toFixed(2)}
                    </td>
                    <td className="py-2.5 pr-3 text-cb-teal font-semibold">
                      {st.active_subscriptions}
                    </td>
                    <td className="py-2.5 text-cb-navy">
                      {st.group_participations}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between text-xs text-cb-navy/75">
        <span>
          Showing {items.length} of {total} students
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={offset === 0 || loading}
            onClick={() => void loadPage(Math.max(0, offset - PAGE_SIZE), search)}
            className="rounded-lg border border-cb-grey bg-cb-white px-3 py-1.5 font-semibold text-cb-navy disabled:opacity-40"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={offset + PAGE_SIZE >= total || loading}
            onClick={() => void loadPage(offset + PAGE_SIZE, search)}
            className="rounded-lg border border-cb-grey bg-cb-white px-3 py-1.5 font-semibold text-cb-navy disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
