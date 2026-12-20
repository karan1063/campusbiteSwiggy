import { FoodSearchClient } from "@/features/student/components/FoodSearchClient";
import { fetchFoodSearchInitialServer } from "@/features/student/server-api";

export const instant = false;

interface FoodPageProps {
  searchParams: Promise<{ q?: string; category?: string; cuisine?: string }>;
}

export default async function StudentFoodSearchPage({
  searchParams,
}: FoodPageProps) {
  const params = await searchParams;
  const query = params.q ?? "";
  const category = params.category ?? "All";
  const cuisine = params.cuisine ?? "All";

  const initial = await fetchFoodSearchInitialServer(query, category, cuisine);

  return (
    <FoodSearchClient
      key={`${query}-${category}-${cuisine}`}
      initialQuery={query}
      initialCategory={category}
      initialCuisine={cuisine}
      initialItems={initial.items}
      initialTotalCount={initial.totalCount}
      restaurants={initial.restaurants}
      categories={initial.categories}
      cuisines={initial.cuisines}
      initialError={initial.error}
    />
  );
}
