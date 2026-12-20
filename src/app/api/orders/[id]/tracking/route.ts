import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session || session.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json({ error: "Order ID is required." }, { status: 400 });
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const [pickupRes, deliveryRes] = await Promise.all([
      supabase.rpc("get_order_pickup_pass", {
        p_order_id: id,
        p_student_id: session.userId,
      }),
      supabase.rpc("get_student_delivery_tracking", {
        p_order_id: id,
        p_student_id: session.userId,
      }),
    ]);

    return NextResponse.json({
      pickupPass: pickupRes.data ?? null,
      deliveryTracking: deliveryRes.data ?? null,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load order tracking details.",
      },
      { status: 500 }
    );
  }
}
