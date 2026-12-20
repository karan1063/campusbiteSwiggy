import { RestaurantProfileClient } from "@/features/restaurant/components/RestaurantProfileClient";
import { fetchRestaurantMenuManageServer } from "@/features/restaurant/server-api";
import { requireRole } from "@/lib/auth/session";

export const instant = false;

export default async function RestaurantProfilePage() {
  const session = await requireRole("restaurant");
  const initial = await fetchRestaurantMenuManageServer(session.userId);

  return (
    <RestaurantProfileClient
      initialRestaurants={initial.restaurants}
      initialError={initial.error}
    />
  );
}
