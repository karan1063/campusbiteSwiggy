"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { StudentHeader } from "@/features/student/components/StudentHeader";
import type { GroupOrderStatus, PickupSlotRow, RestaurantRow } from "@/types/database";

export interface StudentGroupSummary {
  id: string;
  group_name: string;
  invite_code: string;
  restaurant_id: string;
  restaurant_name: string;
  pickup_date: string;
  start_time: string;
  end_time: string;
  join_deadline: string;
  max_participants: number;
  participant_count: number;
  my_role: "leader" | "member";
  my_payment_status: "unpaid" | "paid";
  my_payable_amount: number;
  subtotal_amount: number;
  discount_amount: number;
  total_amount: number;
  status: GroupOrderStatus;
  consolidated_order_id: string | null;
  created_at: string;
}

interface StudentGroupsClientProps {
  studentId: string;
  fullName: string;
  email: string;
  initialGroups: StudentGroupSummary[];
  restaurants: Pick<RestaurantRow, "id" | "name" | "cuisine" | "is_active">[];
  pickupSlots: PickupSlotRow[];
  initialError: string | null;
}

const STATUS_BADGE: Record<GroupOrderStatus, string> = {
  open: "bg-cb-teal/15 text-cb-teal",
  closing: "bg-cb-orange/15 text-cb-orange",
  locked: "bg-cb-navy text-cb-white",
  submitted: "bg-blue-100 text-blue-800",
  preparing: "bg-amber-100 text-amber-800",
  ready_for_pickup: "bg-cb-teal text-cb-white",
  completed: "bg-cb-grey text-cb-navy",
  cancelled: "bg-red-100 text-red-700",
};

function defaultDeadlineValue(): string {
  const d = new Date(Date.now() + 2 * 60 * 60 * 1000);
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60 * 1000);
  return local.toISOString().slice(0, 16);
}

export function StudentGroupsClient({
  studentId,
  fullName,
  email,
  initialGroups,
  restaurants,
  pickupSlots,
  initialError,
}: StudentGroupsClientProps) {
  const router = useRouter();
  const [groups, setGroups] = useState<StudentGroupSummary[]>(initialGroups);
  const [error, setError] = useState<string | null>(initialError);

  // Create form state
  const [groupName, setGroupName] = useState("");
  const [restaurantId, setRestaurantId] = useState(restaurants[0]?.id ?? "");
  const [pickupSlotId, setPickupSlotId] = useState(pickupSlots[0]?.id ?? "");
  const [joinDeadline, setJoinDeadline] = useState(defaultDeadlineValue);
  const [maxParticipants, setMaxParticipants] = useState(10);
  const [creating, setCreating] = useState(false);

  // Join by code state
  const [inviteCode, setInviteCode] = useState("");
  const [joining, setJoining] = useState(false);

  async function refreshGroups() {
    const res = await fetch("/api/groups");
    if (res.ok) {
      const json = (await res.json()) as { groups?: StudentGroupSummary[] };
      if (Array.isArray(json.groups)) {
        setGroups(json.groups);
      }
    }
  }

  async function handleCreateGroup(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setCreating(true);
    try {
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupName,
          restaurantId,
          pickupSlotId,
          joinDeadline: new Date(joinDeadline).toISOString(),
          maxParticipants,
        }),
      });
      const json = (await res.json()) as {
        group?: { id: string };
        error?: string;
      };
      if (!res.ok || !json.group) {
        setError(json.error ?? "Could not create group order.");
        return;
      }
      router.push(`/student/groups/${json.group.id}`);
    } catch {
      setError("Network error while creating group order.");
    } finally {
      setCreating(false);
    }
  }

  async function handleJoinByCode(e: FormEvent) {
    e.preventDefault();
    const cleaned = inviteCode.trim();
    if (!cleaned) {
      setError("Enter a group invite code (e.g. GRP-XXXXXX).");
      return;
    }
    setError(null);
    setJoining(true);
    try {
      const res = await fetch("/api/groups/join", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ codeOrId: cleaned }),
      });
      const json = (await res.json()) as {
        result?: { group_id: string };
        error?: string;
      };
      if (!res.ok || !json.result?.group_id) {
        setError(json.error ?? "Could not join group.");
        return;
      }
      await refreshGroups();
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

      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/student"
              className="text-xs font-semibold text-cb-orange hover:underline"
            >
              ← Back to Student Dashboard
            </Link>
            <h1 className="mt-1 text-2xl font-bold text-cb-navy">
              Group &amp; Bulk Ordering
            </h1>
            <p className="text-sm text-cb-navy/70">
              Pool meals from one restaurant for a shared campus pickup slot and unlock bulk discounts.
            </p>
          </div>
          <Link
            href="/student/groups/join"
            className="rounded-lg border border-cb-navy px-4 py-2 text-xs font-semibold text-cb-navy hover:bg-cb-navy hover:text-cb-white"
          >
            Preview Invite Link
          </Link>
        </div>

        {error ? (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        ) : null}

        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {/* Create Group Form */}
          <section className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-sm">
            <h2 className="text-lg font-bold text-cb-navy">
              Start a New Group Order
            </h2>
            <p className="mt-1 text-xs text-cb-navy/70">
              Choose one active restaurant and a pickup hub slot. Share the invite code with friends.
            </p>

            <form onSubmit={handleCreateGroup} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-cb-navy">
                  Group Name
                </label>
                <input
                  type="text"
                  required
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="e.g. Hostel Block B Lunch"
                  className="mt-1 w-full rounded-lg border border-cb-grey bg-cb-white px-3 py-2 text-sm text-cb-navy focus:border-cb-orange focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-cb-navy">
                  Restaurant (1 per group)
                </label>
                <select
                  required
                  value={restaurantId}
                  onChange={(e) => setRestaurantId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-cb-grey bg-cb-white px-3 py-2 text-sm text-cb-navy focus:border-cb-orange focus:outline-none"
                >
                  {restaurants.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.cuisine})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-cb-navy">
                  Campus Pickup Slot
                </label>
                <select
                  required
                  value={pickupSlotId}
                  onChange={(e) => setPickupSlotId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-cb-grey bg-cb-white px-3 py-2 text-sm text-cb-navy focus:border-cb-orange focus:outline-none"
                >
                  {pickupSlots.map((slot) => (
                    <option key={slot.id} value={slot.id}>
                      {slot.pickup_date} · {slot.start_time.slice(0, 5)}–
                      {slot.end_time.slice(0, 5)} (
                      {Math.max(0, slot.capacity - slot.current_bookings)} spots left)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-cb-navy">
                    Joining Deadline
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={joinDeadline}
                    onChange={(e) => setJoinDeadline(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-cb-grey bg-cb-white px-3 py-2 text-sm text-cb-navy focus:border-cb-orange focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-cb-navy">
                    Max Participants (2–50)
                  </label>
                  <input
                    type="number"
                    min={2}
                    max={50}
                    required
                    value={maxParticipants}
                    onChange={(e) => setMaxParticipants(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-cb-grey bg-cb-white px-3 py-2 text-sm text-cb-navy focus:border-cb-orange focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={creating || restaurants.length === 0 || pickupSlots.length === 0}
                className="w-full rounded-xl bg-cb-orange px-4 py-2.5 text-sm font-semibold text-cb-white transition hover:bg-cb-orange/90 disabled:opacity-50"
              >
                {creating ? "Creating Group..." : "Create Group & Generate Invite Code"}
              </button>
            </form>
          </section>

          {/* Join by Code */}
          <section className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-sm">
            <h2 className="text-lg font-bold text-cb-navy">
              Join an Existing Group
            </h2>
            <p className="mt-1 text-xs text-cb-navy/70">
              Have a code like <span className="font-mono font-semibold">GRP-A1B2C3</span>? Enter it below to join and add your own items.
            </p>

            <form onSubmit={handleJoinByCode} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-cb-navy">
                  Group Invite Code or ID
                </label>
                <input
                  type="text"
                  required
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="GRP-XXXXXX"
                  className="mt-1 w-full rounded-lg border border-cb-grey bg-cb-white px-3 py-2 font-mono text-sm uppercase text-cb-navy focus:border-cb-orange focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={joining}
                  className="rounded-xl bg-cb-navy px-5 py-2.5 text-sm font-semibold text-cb-white transition hover:bg-cb-navy/90 disabled:opacity-50"
                >
                  {joining ? "Joining..." : "Join Group"}
                </button>
                <Link
                  href={
                    inviteCode.trim()
                      ? `/student/groups/join?code=${encodeURIComponent(inviteCode.trim())}`
                      : "/student/groups/join"
                  }
                  className="rounded-xl border border-cb-grey px-4 py-2.5 text-sm font-semibold text-cb-navy hover:border-cb-orange"
                >
                  Preview First
                </Link>
              </div>
            </form>

            <div className="mt-6 rounded-xl bg-cb-warm-white p-4 text-xs text-cb-navy/80">
              <p className="font-semibold text-cb-navy">How CampusBite Group Ordering Works</p>
              <ul className="mt-2 list-disc space-y-1 pl-4">
                <li>Each participant manages only their own cart items.</li>
                <li>Leader locks the group before checkout so prices &amp; bulk discounts finalize.</li>
                <li>Each participant pays their own simulated share before consolidated submission.</li>
                <li>One pickup code is generated for the CampusBite pickup hub.</li>
              </ul>
            </div>
          </section>
        </div>

        {/* My Groups List */}
        <section className="mt-8">
          <h2 className="text-lg font-bold text-cb-navy">
            Your Created &amp; Joined Groups ({groups.length})
          </h2>

          {groups.length === 0 ? (
            <div className="mt-3 rounded-2xl border border-dashed border-cb-grey bg-cb-white p-8 text-center text-sm text-cb-navy/70">
              You haven&apos;t created or joined any group orders yet.
            </div>
          ) : (
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              {groups.map((g) => (
                <div
                  key={g.id}
                  className="flex flex-col justify-between rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-cb-navy">
                          {g.group_name}
                        </h3>
                        <p className="text-xs font-medium text-cb-navy/70">
                          {g.restaurant_name} ·{" "}
                          <span className="font-mono font-semibold text-cb-orange">
                            {g.invite_code}
                          </span>
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                          STATUS_BADGE[g.status] ?? "bg-cb-grey text-cb-navy"
                        }`}
                      >
                        {g.status.replaceAll("_", " ")}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-cb-warm-white p-3 text-xs text-cb-navy/80">
                      <div>
                        <span className="block text-[11px] text-cb-navy/60">
                          Pickup Slot
                        </span>
                        <span className="font-semibold text-cb-navy">
                          {g.pickup_date} · {g.start_time.slice(0, 5)}–
                          {g.end_time.slice(0, 5)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-cb-navy/60">
                          Participants
                        </span>
                        <span className="font-semibold text-cb-navy">
                          {g.participant_count} / {g.max_participants} ({g.my_role})
                        </span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-cb-navy/60">
                          Group Total
                        </span>
                        <span className="font-semibold text-cb-navy">
                          ₹{Number(g.total_amount).toFixed(2)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[11px] text-cb-navy/60">
                          My Share ({g.my_payment_status})
                        </span>
                        <span className="font-semibold text-cb-navy">
                          ₹{Number(g.my_payable_amount).toFixed(2)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2">
                    <span className="text-[11px] text-cb-navy/60">
                      Join deadline: {new Date(g.join_deadline).toLocaleString("en-IN")}
                    </span>
                    <Link
                      href={`/student/groups/${g.id}`}
                      className="rounded-lg bg-cb-orange px-4 py-2 text-xs font-semibold text-cb-white hover:bg-cb-orange/90"
                    >
                      Open Group
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
