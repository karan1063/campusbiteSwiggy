import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "restaurant") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const restaurantId = searchParams.get("restaurantId")?.trim() ?? "";

  if (!restaurantId) {
    return NextResponse.json(
      { error: "restaurantId query parameter is required." },
      { status: 400 }
    );
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const [prepRes, batchesRes] = await Promise.all([
      supabase.rpc("get_restaurant_prep_intelligence", {
        p_owner_id: session.userId,
        p_restaurant_id: restaurantId,
      }),
      supabase.rpc("get_smart_order_batches", {
        p_restaurant_id: restaurantId,
      }),
    ]);

    if (prepRes.error) {
      const status = prepRes.error.code === "42501" ? 403 : 500;
      return NextResponse.json({ error: prepRes.error.message }, { status });
    }

    return NextResponse.json({
      prep: prepRes.data ?? null,
      batches: Array.isArray(batchesRes.data) ? batchesRes.data : [],
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load restaurant prep intelligence.",
      },
      { status: 500 }
    );
  }
}
