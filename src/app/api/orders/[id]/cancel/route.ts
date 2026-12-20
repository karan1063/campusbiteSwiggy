import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session || session.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(id)) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  try {
    let reason = "Cancelled by student";
    try {
      const body = (await request.json()) as { reason?: string };
      if (typeof body.reason === "string" && body.reason.trim()) {
        reason = body.reason.trim().slice(0, 200);
      }
    } catch {
      // Optional body
    }

    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("cancel_student_order", {
      p_order_id: id,
      p_student_id: session.userId,
      p_reason: reason,
    });

    if (error) {
      const status =
        error.code === "P0002"
          ? 404
          : error.code === "42501"
          ? 403
          : error.code === "22023"
          ? 409
          : 400;
      return NextResponse.json({ error: error.message }, { status });
    }

    return NextResponse.json({ order: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Unable to cancel order.",
      },
      { status: 500 }
    );
  }
}
