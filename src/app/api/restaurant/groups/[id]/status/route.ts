import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

function mapRpcStatus(code?: string): number {
  if (code === "42501") return 403;
  if (code === "P0002") return 404;
  if (code === "22023" || code === "23505") return 400;
  return 500;
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session || session.role !== "restaurant") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    const body = (await request.json()) as {
      nextStatus?: string;
      reason?: string;
    };

    const nextStatus =
      typeof body.nextStatus === "string" ? body.nextStatus.trim() : "";
    const reason = typeof body.reason === "string" ? body.reason.trim() : null;

    if (!["preparing", "ready_for_pickup", "cancelled"].includes(nextStatus)) {
      return NextResponse.json(
        {
          error:
            "Valid nextStatus (preparing, ready_for_pickup, cancelled) is required.",
        },
        { status: 400 }
      );
    }

    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc(
      "restaurant_update_group_order_status",
      {
        p_group_id: id,
        p_owner_id: session.userId,
        p_next_status: nextStatus,
        p_reason: reason,
      }
    );

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: mapRpcStatus(error.code) }
      );
    }

    return NextResponse.json({ group: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to update group order status.",
      },
      { status: 500 }
    );
  }
}
