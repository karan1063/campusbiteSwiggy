import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session || session.role !== "delivery") {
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
    const reason =
      typeof body.reason === "string" ? body.reason.trim() : null;

    if (!nextStatus) {
      return NextResponse.json(
        { error: "nextStatus is required." },
        { status: 400 }
      );
    }

    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc(
      "delivery_partner_update_status",
      {
        p_partner_id: session.userId,
        p_order_id: id,
        p_next_status: nextStatus,
        p_reason: reason,
      }
    );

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

    return NextResponse.json({ delivery: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to update delivery status.",
      },
      { status: 500 }
    );
  }
}
