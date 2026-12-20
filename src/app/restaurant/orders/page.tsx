import { RestaurantOrdersClient } from "@/features/restaurant/components/RestaurantOrdersClient";
import { fetchRestaurantDashboardServer } from "@/features/restaurant/server-api";
import { requireRole } from "@/lib/auth/session";

export const instant = false;

export default async function RestaurantOrdersPage() {
  const session = await requireRole("restaurant");
  const initial = await fetchRestaurantDashboardServer(session.userId);

  return (
    <RestaurantOrdersClient
      initialOrders={initial.orders}
      initialError={initial.error}
    />
  );
}
