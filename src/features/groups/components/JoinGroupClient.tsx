"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { StudentHeader } from "@/features/student/components/StudentHeader";
import type { GroupOrderStatus } from "@/types/database";

export interface GroupPreview {
  id: string;
  group_name: string;
  invite_code: string;
  restaurant_name: string;
  pickup_date: string;
  start_time: string;
  end_time: string;
  join_deadline: string;
  participant_count: number;
  max_participants: number;
  status: GroupOrderStatus;
}

interface JoinGroupClientProps {
  studentId: string;
  fullName: string;
  email: string;
  initialCode: string;
  initialPreview: GroupPreview | null;
  initialError: string | null;
}

export function JoinGroupClient({
  studentId,
  fullName,
  email,
  initialCode,
  initialPreview,
  initialError,
}: JoinGroupClientProps) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode);
  const [preview, setPreview] = useState<GroupPreview | null>(initialPreview);
  const [loading, setLoading] = useState(false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    setPreview(null);
    try {
      const res = await fetch(
        `/api/groups/join?code=${encodeURIComponent(trimmed)}`
      );
      const json = (await res.json()) as {
        preview?: GroupPreview | null;
        error?: string;
      };
      if (!res.ok || !json.preview) {
        setError(json.error ?? "Group not found for that invite code.");
        return;
      }
      setPreview(json.preview);
    } catch {
      setError("Failed to preview group.");
    } finally {
      setLoading(false);
    }
  }

  async function handleConfirmJoin() {
    if (!preview) return;
    setJoining(true);
    setError(null);
    try {
      const res = await fetch("/api/groups/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ codeOrId: preview.invite_code }),
      });
      const json = (await res.json()) as {
        result?: { group_id: string };
        error?: string;
      };
      if (!res.ok || !json.result?.group_id) {
        setError(json.error ?? "Unable to join group.");
        return;
      }
      router.push(`/student/groups/${json.result.group_id}`);
    } catch {
      setError("Network error while joining group.");
    } finally {
      setJoining(false);
    }
  }

  return (
    <div className="min-h-screen bg-cb-warm-white">
      <StudentHeader studentId={studentId} fullName={fullName} email={email} />

      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        <Link
          href="/student/groups"
          className="text-xs font-semibold text-cb-orange hover:underline"
        >
          ← Back to Group Orders
        </Link>

        <div className="mt-3 rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-sm">
          <h1 className="text-xl font-bold text-cb-navy">
            Preview &amp; Join Group Order
          </h1>
          <p className="mt-1 text-xs text-cb-navy/70">
            Verify the restaurant, pickup slot, and joining deadline before joining.
          </p>

          <form onSubmit={handleSearch} className="mt-4 flex gap-2">
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Enter invite code (e.g. GRP-A1B2C3)"
              className="flex-1 rounded-lg border border-cb-grey px-3 py-2 font-mono text-sm uppercase text-cb-navy focus:border-cb-orange focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-cb-navy px-4 py-2 text-xs font-semibold text-cb-white hover:bg-cb-navy/90 disabled:opacity-50"
            >
              {loading ? "Checking..." : "Preview"}
            </button>
          </form>

          {error ? (
            <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          ) : null}

          {preview ? (
            <div className="mt-5 rounded-xl border border-cb-grey bg-cb-warm-white p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-cb-navy">
                    {preview.group_name}
                  </h2>
                  <p className="text-xs font-medium text-cb-navy/75">
                    {preview.restaurant_name} ·{" "}
                    <span className="font-mono font-semibold text-cb-orange">
                      {preview.invite_code}
                    </span>
                  </p>
                </div>
                <span className="rounded-full bg-cb-navy px-2.5 py-0.5 text-[11px] font-semibold uppercase text-cb-white">
                  {preview.status.replaceAll("_", " ")}
                </span>
              </div>

              <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <dt className="text-cb-navy/60">Pickup Slot</dt>
                  <dd className="font-semibold text-cb-navy">
                    {preview.pickup_date} · {preview.start_time.slice(0, 5)}–
                    {preview.end_time.slice(0, 5)}
                  </dd>
                </div>
                <div>
                  <dt className="text-cb-navy/60">Participants</dt>
                  <dd className="font-semibold text-cb-navy">
                    {preview.participant_count} / {preview.max_participants}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-cb-navy/60">Joining Deadline</dt>
                  <dd className="font-semibold text-cb-navy">
                    {new Date(preview.join_deadline).toLocaleString("en-IN")}
                  </dd>
                </div>
              </dl>

              <button
                type="button"
                onClick={handleConfirmJoin}
                disabled={joining}
                className="mt-5 w-full rounded-xl bg-cb-orange px-4 py-2.5 text-sm font-semibold text-cb-white hover:bg-cb-orange/90 disabled:opacity-50"
              >
                {joining ? "Joining Group..." : "Join This Group"}
              </button>
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
