"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import type { PickupSlotRow, RestaurantRow } from "@/types/database";

interface GroupSummary {
  id: string;
  group_name: string;
  invite_code: string;
  restaurant_name: string;
  status: string;
  member_count: number;
  max_participants: number;
  join_deadline: string;
}

interface GroupMealRoomsSectionProps {
  restaurants: RestaurantRow[];
  slots: PickupSlotRow[];
  selectedSlotId: string;
}

export function GroupMealRoomsSection({
  restaurants,
  slots,
  selectedSlotId,
}: GroupMealRoomsSectionProps) {
  const router = useRouter();
  const activeRestaurants = restaurants.filter((r) => r.is_active);
  const activeSlots = slots.filter(
    (s) => s.is_active && s.capacity - s.current_bookings > 0
  );

  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [roomName, setRoomName] = useState("");
  const [restaurantId, setRestaurantId] = useState(
    activeRestaurants[0]?.id ?? ""
  );
  const [slotId, setSlotId] = useState(
    selectedSlotId || activeSlots[0]?.id || ""
  );
  const [joinCode, setJoinCode] = useState("");
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadGroups() {
      try {
        const res = await fetch("/api/groups", { cache: "no-store" });
        if (!res.ok || !active) return;
        const payload = (await res.json()) as { groups?: GroupSummary[] };
        if (active && Array.isArray(payload.groups)) {
          setGroups(payload.groups);
        }
      } catch {
        // Non-blocking preview
      }
    }
    void loadGroups();
    return () => {
      active = false;
    };
  }, []);

  async function handleCreateRoom(e: FormEvent) {
    e.preventDefault();
    if (!roomName.trim() || !restaurantId || !slotId) {
      setError("Please enter a room name, restaurant, and meal window.");
      return;
    }
    setCreating(true);
    setError(null);

    try {
      const deadlineIso = new Date(Date.now() + 2 * 3600 * 1000).toISOString();
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          groupName: roomName.trim(),
          restaurantId,
          pickupSlotId: slotId,
          joinDeadline: deadlineIso,
          maxParticipants: 10,
        }),
      });
      const payload = (await res.json()) as {
        group?: { id?: string };
        error?: string;
      };
      if (!res.ok || !payload.group?.id) {
        setError(payload.error ?? "Unable to create Lunch Room.");
        setCreating(false);
        return;
      }
      router.push(`/student/groups/${payload.group.id}`);
    } catch {
      setError("Network error while creating Lunch Room.");
      setCreating(false);
    }
  }

  function handleJoinRoom(e: FormEvent) {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!cleaned) return;
    router.push(`/student/groups/join?code=${encodeURIComponent(cleaned)}`);
  }

  const openRooms = groups
    .filter((g) => g.status === "open" || g.status === "closing")
    .slice(0, 3);

  return (
    <section
      aria-labelledby="group-meal-rooms-heading"
      className="rounded-2xl border border-cb-grey bg-cb-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-cb-grey pb-4">
        <div>
          <span className="inline-block rounded-full bg-cb-teal/10 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wide text-cb-teal">
            Group Meal Rooms
          </span>
          <h2
            id="group-meal-rooms-heading"
            className="mt-2 text-xl font-bold text-cb-navy"
          >
            Eating with friends?
          </h2>
          <p className="mt-0.5 text-xs text-cb-muted sm:text-sm">
            Create a Lunch Room and combine everyone&apos;s food into one
            restaurant order.
          </p>
        </div>
        <Link
          href="/student/groups"
          className="rounded-xl border border-cb-grey bg-cb-bg px-3.5 py-2 text-xs font-bold text-cb-navy transition-colors hover:border-cb-orange hover:text-cb-orange"
        >
          Manage All Rooms &rarr;
        </Link>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        {/* Quick Create Lunch Room */}
        <form
          onSubmit={handleCreateRoom}
          className="space-y-3 rounded-2xl border border-cb-grey bg-cb-warm-white p-4"
        >
          <p className="text-xs font-bold uppercase tracking-wide text-cb-orange">
            Create a Lunch Room
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <input
              type="text"
              required
              placeholder="Room name (e.g. CS-B Lunch)"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              className="rounded-xl border border-cb-grey bg-cb-white px-3 py-2 text-xs font-medium text-cb-navy outline-none focus:border-cb-orange sm:col-span-2"
            />
            <select
              aria-label="Select restaurant for group room"
              value={restaurantId}
              onChange={(e) => setRestaurantId(e.target.value)}
              className="rounded-xl border border-cb-grey bg-cb-white px-3 py-2 text-xs font-semibold text-cb-navy outline-none focus:border-cb-orange"
            >
              {activeRestaurants.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Select slot for group room"
              value={slotId}
              onChange={(e) => setSlotId(e.target.value)}
              className="rounded-xl border border-cb-grey bg-cb-white px-3 py-2 text-xs font-semibold text-cb-navy outline-none focus:border-cb-orange"
            >
              {activeSlots.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.pickup_date} · {s.start_time.slice(0, 5)}–
                  {s.end_time.slice(0, 5)}
                </option>
              ))}
            </select>
          </div>
          {error ? (
            <p className="text-xs font-semibold text-red-600">{error}</p>
          ) : null}
          <button
            type="submit"
            disabled={creating || activeRestaurants.length === 0 || activeSlots.length === 0}
            className="w-full rounded-xl bg-cb-orange px-4 py-2.5 text-xs font-bold text-cb-white shadow-xs transition-colors hover:bg-cb-orange-hover disabled:opacity-50"
          >
            {creating ? "Creating Room..." : "Create Lunch Room & Get Invite Code"}
          </button>
        </form>

        {/* Join Room + Active Rooms */}
        <div className="flex flex-col justify-between gap-4 rounded-2xl border border-cb-grey bg-cb-bg p-4">
          <form onSubmit={handleJoinRoom} className="space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wide text-cb-navy">
              Join a Friend&apos;s Room
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Enter Room Code (e.g. GRP-XXXXXX)"
                className="w-full rounded-xl border border-cb-grey bg-cb-white px-3 py-2 text-xs font-semibold uppercase text-cb-navy outline-none focus:border-cb-orange"
              />
              <button
                type="submit"
                disabled={!joinCode.trim()}
                className="shrink-0 rounded-xl bg-cb-navy px-4 py-2 text-xs font-bold text-cb-white transition-colors hover:bg-cb-navy/90 disabled:opacity-50"
              >
                Join Room
              </button>
            </div>
          </form>

          {openRooms.length > 0 ? (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-cb-muted">
                Your Active Rooms
              </p>
              {openRooms.map((room) => (
                <Link
                  key={room.id}
                  href={`/student/groups/${room.id}`}
                  className="flex items-center justify-between gap-2 rounded-xl border border-cb-grey bg-cb-white px-3 py-2 text-xs transition-colors hover:border-cb-orange"
                >
                  <div className="min-w-0">
                    <p className="truncate font-bold text-cb-navy">
                      {room.group_name}
                    </p>
                    <p className="truncate text-[11px] text-cb-muted">
                      {room.restaurant_name} &middot; {room.member_count}/
                      {room.max_participants} members &middot;{" "}
                      <span className="font-mono font-semibold text-cb-orange">
                        {room.invite_code}
                      </span>
                    </p>
                  </div>
                  <span className="shrink-0 font-bold text-cb-orange">
                    Open &rarr;
                  </span>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-xs text-cb-muted">
              No active group rooms yet. Create one or enter a friend&apos;s
              room code to combine orders and unlock group discounts.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
