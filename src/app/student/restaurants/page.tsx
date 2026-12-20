import { RestaurantListClient } from "@/features/student/components/RestaurantListClient";
import { fetchRestaurantListDataServer } from "@/features/student/server-api";

export const instant = false;

interface RestaurantsPageProps {
  searchParams: Promise<{ q?: string; cuisine?: string }>;
}

export default async function StudentRestaurantsPage({
  searchParams,
}: RestaurantsPageProps) {
  const [params, initialData] = await Promise.all([
    searchParams,
    fetchRestaurantListDataServer(),
  ]);
  const query = params.q ?? "";
  const cuisine = params.cuisine ?? "All";

  return (
    <RestaurantListClient
      key={`${query}-${cuisine}`}
      initialQuery={query}
      initialCuisine={cuisine}
      initialRestaurants={initialData.restaurants}
      initialCategoryMap={initialData.categoryMap}
      initialError={initialData.error}
    />
  );
}
