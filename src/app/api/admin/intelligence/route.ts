import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const days = Number(searchParams.get("days") ?? 30);
  const startDate = searchParams.get("startDate")?.trim() || null;
  const endDate = searchParams.get("endDate")?.trim() || null;

  try {
    const supabase = createSupabasePublicServerClient();
    const [batchesRes, demandRes, slotsRes, opsRes] = await Promise.all([
      supabase.rpc("get_smart_order_batches", { p_restaurant_id: null }),
      supabase.rpc("get_demand_intelligence", {
        p_days: Number.isFinite(days) ? Math.max(1, Math.min(days, 365)) : 30,
      }),
      supabase.rpc("get_smart_slot_recommendations"),
      supabase.rpc("get_admin_operations_intelligence", {
        p_start_date: startDate,
        p_end_date: endDate,
      }),
    ]);

    const err =
      batchesRes.error ??
      demandRes.error ??
      slotsRes.error ??
      opsRes.error ??
      null;

    if (err) {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }

    return NextResponse.json({
      batches: Array.isArray(batchesRes.data) ? batchesRes.data : [],
      demand: demandRes.data ?? null,
      slotRecommendations: Array.isArray(slotsRes.data) ? slotsRes.data : [],
      operations: opsRes.data ?? null,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load operations intelligence.",
      },
      { status: 500 }
    );
  }
}
