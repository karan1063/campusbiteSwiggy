"use client";

import { useState } from "react";

export interface AdminActivityLogItem {
  id: string;
  actor_id: string;
  actor_name: string;
  action: string;
  target_type: string;
  target_id: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

interface AdminLogsClientProps {
  initialTotal: number;
  initialItems: AdminActivityLogItem[];
  initialError: string | null;
}

const PAGE_SIZE = 25;

export function AdminLogsClient({
  initialTotal,
  initialItems,
  initialError,
}: AdminLogsClientProps) {
  const [items, setItems] = useState<AdminActivityLogItem[]>(initialItems);
  const [total, setTotal] = useState(initialTotal);
  const [actionFilter, setActionFilter] = useState("");
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  async function loadPage(nextOffset = 0, nextAction = actionFilter) {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (nextAction) params.set("action", nextAction);
      params.set("limit", String(PAGE_SIZE));
      params.set("offset", String(nextOffset));

      const res = await fetch(`/api/admin/logs?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        result?: { total: number; items: AdminActivityLogItem[] };
        error?: string;
      };
      if (!res.ok || !json.result) {
        setError(json.error ?? "Failed to load activity logs.");
        return;
      }
      setTotal(json.result.total);
      setItems(json.result.items);
      setOffset(nextOffset);
    } catch {
      setError("Network error while loading activity logs.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-cb-navy">
              Platform Activity Logs
            </h1>
            <p className="mt-1 text-xs text-cb-navy/70">
              Immutable audit trail of administrative approvals, suspensions, and ownership changes.
            </p>
          </div>
          <select
            value={actionFilter}
            onChange={(e) => {
              setActionFilter(e.target.value);
              void loadPage(0, e.target.value);
            }}
            className="rounded-lg border border-cb-grey px-3 py-2 text-xs text-cb-navy"
          >
            <option value="">All Actions</option>
            <option value="restaurant_approve">Restaurant Approved</option>
            <option value="restaurant_reject">Restaurant Rejected</option>
            <option value="restaurant_suspend">Restaurant Suspended</option>
            <option value="restaurant_reactivate">Restaurant Reactivated</option>
            <option value="ownership_reassigned">Ownership Reassigned</option>
          </select>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs">
        {items.length === 0 ? (
          <p className="py-8 text-center text-sm text-cb-navy/70">
            No administrative actions logged yet.
          </p>
        ) : (
          <div className="space-y-3">
            {items.map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-cb-grey/80 bg-cb-warm-white p-3.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold uppercase text-cb-navy">
                    {log.action.replaceAll("_", " ")}
                  </span>
                  <span className="text-cb-navy/60">
                    {new Date(log.created_at).toLocaleString("en-IN")}
                  </span>
                </div>
                <p className="mt-1 text-cb-navy/80">
                  Actor: <strong>{log.actor_name}</strong> · Target:{" "}
                  <span className="font-mono">{log.target_type}:{log.target_id}</span>
                </p>
                <pre className="mt-1.5 overflow-x-auto rounded-lg bg-cb-white p-2 font-mono text-[11px] text-cb-navy/75">
                  {JSON.stringify(log.metadata)}
                </pre>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between text-xs text-cb-navy/75">
        <span>
          Showing {items.length} of {total} log entries
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={offset === 0 || loading}
            onClick={() =>
              void loadPage(Math.max(0, offset - PAGE_SIZE), actionFilter)
            }
            className="rounded-lg border border-cb-grey bg-cb-white px-3 py-1.5 font-semibold text-cb-navy disabled:opacity-40"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={offset + PAGE_SIZE >= total || loading}
            onClick={() => void loadPage(offset + PAGE_SIZE, actionFilter)}
            className="rounded-lg border border-cb-grey bg-cb-white px-3 py-1.5 font-semibold text-cb-navy disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
