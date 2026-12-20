import type { PickupSlotRow } from "@/types/database";

interface PickupSlotsPreviewProps {
  slots: PickupSlotRow[];
  isLoading: boolean;
  error: string | null;
}

function formatTimeRange(start: string, end: string): string {
  return `${start.slice(0, 5)} – ${end.slice(0, 5)}`;
}

export function PickupSlotsPreview({
  slots,
  isLoading,
  error,
}: PickupSlotsPreviewProps) {
  if (isLoading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="h-24 animate-pulse rounded-xl border border-cb-grey bg-cb-white"
          />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        Unable to load pickup slots: {error}
      </div>
    );
  }

  if (slots.length === 0) {
    return (
      <div className="rounded-xl border border-cb-grey bg-cb-white p-5 text-sm text-cb-navy/70">
        No pickup slots are currently scheduled.
      </div>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {slots.map((slot) => {
        const remaining = Math.max(0, slot.capacity - slot.current_bookings);
        const isAvailable = slot.is_active && remaining > 0;

        return (
          <div
            key={slot.id}
            className="rounded-xl border border-cb-grey bg-cb-white p-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-cb-navy/70">
                {slot.pickup_date}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  isAvailable
                    ? "bg-cb-teal/15 text-cb-teal"
                    : "bg-cb-grey text-cb-navy/70"
                }`}
              >
                {!slot.is_active
                  ? "Inactive"
                  : remaining > 0
                  ? "Available"
                  : "Full"}
              </span>
            </div>
            <p className="mt-2 text-sm font-bold text-cb-navy">
              {formatTimeRange(slot.start_time, slot.end_time)}
            </p>
            <p className="mt-1 text-xs text-cb-navy/70">
              Remaining capacity:{" "}
              <span className="font-semibold text-cb-navy">
                {remaining} / {slot.capacity}
              </span>
            </p>
          </div>
        );
      })}
    </div>
  );
}
