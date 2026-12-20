import {
  AdminIntelligenceClient,
  type AdminOpsIntelligence,
  type DemandIntelligenceData,
  type SlotRecommendationItem,
  type SmartBatchSuggestion,
} from "@/features/intelligence/components/AdminIntelligenceClient";
import { requireRole } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export const instant = false;

export default async function AdminIntelligencePage() {
  await requireRole("admin");
  const supabase = createSupabasePublicServerClient();

  const [batchesRes, demandRes, slotsRes, opsRes] = await Promise.all([
    supabase.rpc("get_smart_order_batches", { p_restaurant_id: null }),
    supabase.rpc("get_demand_intelligence", { p_days: 30 }),
    supabase.rpc("get_smart_slot_recommendations"),
    supabase.rpc("get_admin_operations_intelligence", {
      p_start_date: null,
      p_end_date: null,
    }),
  ]);

  return (
    <AdminIntelligenceClient
      initialBatches={(batchesRes.data ?? []) as SmartBatchSuggestion[]}
      initialDemand={(demandRes.data as DemandIntelligenceData) ?? null}
      initialSlots={(slotsRes.data ?? []) as SlotRecommendationItem[]}
      initialOps={(opsRes.data as AdminOpsIntelligence) ?? null}
      initialError={
        batchesRes.error?.message ??
        demandRes.error?.message ??
        slotsRes.error?.message ??
        opsRes.error?.message ??
        null
      }
    />
  );
}
