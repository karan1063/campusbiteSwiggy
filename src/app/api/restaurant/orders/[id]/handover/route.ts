import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session || session.role !== "restaurant") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Order ID is required." }, { status: 400 });
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("restaurant_handover_to_hub", {
      p_owner_id: session.userId,
      p_order_id: id,
    });

    if (error) {
      const status =
        error.code === "42501"
          ? 403
          : error.code === "P0002"
          ? 404
          : error.code === "22023"
          ? 400
          : 500;
      return NextResponse.json({ error: error.message }, { status });
    }

    return NextResponse.json({ handover: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to record restaurant handover.",
      },
      { status: 500 }
    );
  }
}
