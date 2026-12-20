import Link from "next/link";
import { StudentRewardsClient } from "@/features/student/components/StudentRewardsClient";
import { requireRole } from "@/lib/auth/session";

export const instant = false;

export default async function StudentRewardsPage() {
  await requireRole("student");

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/student"
          className="text-xs font-semibold text-cb-orange hover:underline"
        >
          &larr; Back to Student Dashboard
        </Link>
        <h1 className="mt-1 text-2xl font-bold text-cb-navy">
          Offers, Coupons &amp; CampusBite Rewards
        </h1>
        <p className="text-xs text-cb-navy/65">
          Track reward points, apply eligible coupons, and invite friends.
        </p>
      </div>

      <StudentRewardsClient />
    </div>
  );
}
