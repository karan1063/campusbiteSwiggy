import { RestaurantOffersClient } from "@/features/restaurant/components/RestaurantOffersClient";
import { RestaurantShell } from "@/features/restaurant/components/RestaurantShell";
import { requireRole } from "@/lib/auth/session";

export const instant = false;

export default async function RestaurantOffersPage() {
  const session = await requireRole("restaurant");

  return (
    <RestaurantShell ownerName={session.fullName} ownerEmail={session.email}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-cb-navy">
            Restaurant Offers &amp; Coupons
          </h1>
          <p className="text-xs text-cb-navy/65">
            Create and manage restaurant-funded promotional coupons for your
            assigned kitchen.
          </p>
        </div>
        <RestaurantOffersClient />
      </div>
    </RestaurantShell>
  );
}
