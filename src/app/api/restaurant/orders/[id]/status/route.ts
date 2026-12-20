import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

const ALLOWED_RESTAURANT_STATUSES = [
  "confirmed",
  "preparing",
  "ready_for_pickup",
  "cancelled",
] as const;

type AllowedStatus = (typeof ALLOWED_RESTAURANT_STATUSES)[number];

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session || session.role !== "restaurant") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const uuidRegex =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(id)) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  try {
    const body = (await request.json()) as {
      nextStatus?: string;
      reason?: string;
    };
    const nextStatus = body.nextStatus as AllowedStatus | undefined;
    const reason = typeof body.reason === "string" ? body.reason.trim() : "";

    if (!nextStatus || !ALLOWED_RESTAURANT_STATUSES.includes(nextStatus)) {
      return NextResponse.json(
        { error: "Invalid or unauthorized order status requested." },
        { status: 400 }
      );
    }

    if (nextStatus === "cancelled" && !reason) {
      return NextResponse.json(
        { error: "Please provide a reason for rejecting this order." },
        { status: 400 }
      );
    }

    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc(
      "restaurant_update_order_status",
      {
        p_order_id: id,
        p_owner_id: session.userId,
        p_next_status: nextStatus,
        p_reason: reason || null,
      }
    );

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
          err instanceof Error
            ? err.message
            : "Unable to update order status.",
      },
      { status: 400 }
    );
  }
}
