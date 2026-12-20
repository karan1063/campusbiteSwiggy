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
  if (!session || session.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    const body = (await request.json()) as { idempotencyKey?: string };
    const idempotencyKey =
      typeof body.idempotencyKey === "string" ? body.idempotencyKey.trim() : "";

    if (!idempotencyKey) {
      return NextResponse.json(
        { error: "Idempotency key is required." },
        { status: 400 }
      );
    }

    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("submit_group_order_checkout", {
      p_group_id: id,
      p_leader_id: session.userId,
      p_idempotency_key: idempotencyKey,
    });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: mapRpcStatus(error.code) }
      );
    }

    return NextResponse.json({ checkout: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Group order checkout failed.",
      },
      { status: 500 }
    );
  }
}
