import { RestaurantMenuClient } from "@/features/student/components/RestaurantMenuClient";
import { fetchRestaurantMenuDataServer } from "@/features/student/server-api";

export const instant = false;

interface RestaurantDetailPageProps {
  params: Promise<{ id: string }>;
}

export default async function StudentRestaurantDetailPage({
  params,
}: RestaurantDetailPageProps) {
  const { id } = await params;
  const initialData = await fetchRestaurantMenuDataServer(id);

  return (
    <RestaurantMenuClient
      initialRestaurant={initialData.restaurant}
      initialMenuItems={initialData.menuItems}
      initialSlots={initialData.slots}
      initialError={initialData.error}
    />
  );
}
