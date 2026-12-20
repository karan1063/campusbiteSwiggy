import Link from "next/link";
import { PickupSlotsPreview } from "@/features/student/components/PickupSlotsPreview";
import { fetchPickupSlotsServer } from "@/features/student/server-api";
import { requireRole } from "@/lib/auth/session";

export const instant = false;

export default async function StudentPickupSlotsPage() {
  await requireRole("student");
  const { slots, error } = await fetchPickupSlotsServer();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/student"
            className="text-xs font-semibold text-cb-orange hover:underline"
          >
            &larr; Back to Home
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-cb-navy">
            Available Pickup Slots
          </h1>
          <p className="text-xs text-cb-muted">
            Live Campus Pickup Hub slot windows and remaining batch capacity.
          </p>
        </div>
        <Link
          href="/student/restaurants"
          className="rounded-xl bg-cb-orange px-4 py-2.5 text-xs font-bold text-cb-white shadow-xs transition-colors hover:bg-cb-orange-hover"
        >
          Browse Restaurants &amp; Order &rarr;
        </Link>
      </div>

      <PickupSlotsPreview slots={slots} isLoading={false} error={error} />
    </div>
  );
}
