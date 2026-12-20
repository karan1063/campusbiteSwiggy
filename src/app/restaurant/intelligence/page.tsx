import {
  RestaurantIntelligenceClient,
  type RestaurantPrepIntel,
} from "@/features/intelligence/components/RestaurantIntelligenceClient";
import type { SmartBatchSuggestion } from "@/features/intelligence/components/AdminIntelligenceClient";
import { fetchRestaurantMenuManageServer } from "@/features/restaurant/server-api";
import { requireRole } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export const instant = false;

export default async function RestaurantIntelligencePage() {
  const session = await requireRole("restaurant");
  const { restaurants, selectedRestaurantId, error } =
    await fetchRestaurantMenuManageServer(session.userId);

  let initialPrep: RestaurantPrepIntel | null = null;
  let initialBatches: SmartBatchSuggestion[] = [];
  let intelError = error;

  if (selectedRestaurantId) {
    const supabase = createSupabasePublicServerClient();
    const [prepRes, batchesRes] = await Promise.all([
      supabase.rpc("get_restaurant_prep_intelligence", {
        p_owner_id: session.userId,
        p_restaurant_id: selectedRestaurantId,
      }),
      supabase.rpc("get_smart_order_batches", {
        p_restaurant_id: selectedRestaurantId,
      }),
    ]);
    initialPrep = (prepRes.data as RestaurantPrepIntel) ?? null;
    initialBatches = (batchesRes.data ?? []) as SmartBatchSuggestion[];
    intelError =
      intelError ?? prepRes.error?.message ?? batchesRes.error?.message ?? null;
  }

  return (
    <RestaurantIntelligenceClient
      restaurants={restaurants.map((r) => ({ id: r.id, name: r.name }))}
      initialRestaurantId={selectedRestaurantId ?? ""}
      initialPrep={initialPrep}
      initialBatches={initialBatches}
      initialError={intelError}
    />
  );
}
