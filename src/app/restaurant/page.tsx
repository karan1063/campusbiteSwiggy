import { RestaurantOverviewClient } from "@/features/restaurant/components/RestaurantOverviewClient";
import { fetchRestaurantDashboardServer } from "@/features/restaurant/server-api";
import { requireRole } from "@/lib/auth/session";

export const instant = false;

interface DashboardPageProps {
  searchParams: Promise<{ access?: string }>;
}

export default async function RestaurantDashboardPage({
  searchParams,
}: DashboardPageProps) {
  const [session, params] = await Promise.all([
    requireRole("restaurant"),
    searchParams,
  ]);
  const initial = await fetchRestaurantDashboardServer(session.userId);

  return (
    <RestaurantOverviewClient
      initialRestaurant={initial.restaurant}
      initialOrders={initial.orders}
      initialError={initial.error}
      accessDenied={params.access === "denied"}
    />
  );
}
