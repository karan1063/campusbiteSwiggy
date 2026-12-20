import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";
import type { RestaurantOrderItem } from "@/types/database";

export async function GET() {
  const session = await getServerSession();
  if (!session || session.role !== "restaurant") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("get_restaurant_orders", {
      p_owner_id: session.userId,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      orders: (data ?? []) as RestaurantOrderItem[],
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load restaurant orders.",
      },
      { status: 500 }
    );
  }
}
