import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const kind = searchParams.get("kind")?.trim() || "all";
  const restaurantId = searchParams.get("restaurantId")?.trim() || null;
  const status = searchParams.get("status")?.trim() || null;
  const paymentStatus = searchParams.get("paymentStatus")?.trim() || null;
  const startDate = searchParams.get("startDate")?.trim() || null;
  const endDate = searchParams.get("endDate")?.trim() || null;
  const limit = Number(searchParams.get("limit") ?? 20);
  const offset = Number(searchParams.get("offset") ?? 0);

  try {
    const supabase = createSupabasePublicServerClient();
    const [ordersRes, restRes] = await Promise.all([
      supabase.rpc("admin_list_unified_orders", {
        p_kind: kind,
        p_restaurant_id: restaurantId,
        p_status: status,
        p_payment_status: paymentStatus,
        p_start_date: startDate,
        p_end_date: endDate,
        p_limit: Number.isFinite(limit) ? limit : 20,
        p_offset: Number.isFinite(offset) ? offset : 0,
      }),
      supabase
        .from("restaurants")
        .select("id, name")
        .order("name", { ascending: true }),
    ]);

    if (ordersRes.error) {
      return NextResponse.json(
        { error: ordersRes.error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      result: ordersRes.data,
      restaurants: restRes.data ?? [],
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to load orders.",
      },
      { status: 500 }
    );
  }
}
