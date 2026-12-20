import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const restaurantId = searchParams.get("restaurantId")?.trim() || null;
  const status = searchParams.get("status")?.trim() || null;
  const date = searchParams.get("date")?.trim() || null;

  try {
    const supabase = createSupabasePublicServerClient();
    const [overviewRes, restaurantsRes] = await Promise.all([
      supabase.rpc("get_admin_group_orders_overview", {
        p_restaurant_id: restaurantId,
        p_status: status,
        p_date: date,
      }),
      supabase
        .from("restaurants")
        .select("id, name")
        .order("name", { ascending: true }),
    ]);

    if (overviewRes.error) {
      return NextResponse.json(
        { error: overviewRes.error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      overview: overviewRes.data,
      restaurants: restaurantsRes.data ?? [],
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load admin group orders overview.",
      },
      { status: 500 }
    );
  }
}
