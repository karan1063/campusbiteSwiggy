import { RestaurantMenuManageClient } from "@/features/restaurant/components/RestaurantMenuManageClient";
import { fetchRestaurantMenuManageServer } from "@/features/restaurant/server-api";
import { requireRole } from "@/lib/auth/session";

export const instant = false;

export default async function RestaurantMenuManagePage() {
  const session = await requireRole("restaurant");
  const initial = await fetchRestaurantMenuManageServer(session.userId);

  return (
    <RestaurantMenuManageClient
      restaurants={initial.restaurants}
      initialRestaurantId={initial.selectedRestaurantId}
      initialItems={initial.menuItems}
      initialError={initial.error}
    />
  );
}
