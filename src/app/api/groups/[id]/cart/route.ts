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
    const body = (await request.json()) as {
      menuItemId?: string;
      quantity?: number;
    };

    const menuItemId =
      typeof body.menuItemId === "string" ? body.menuItemId.trim() : "";
    const quantity = Number(body.quantity ?? 0);

    if (!menuItemId || !Number.isFinite(quantity) || quantity < 0) {
      return NextResponse.json(
        { error: "Valid menuItemId and non-negative quantity are required." },
        { status: 400 }
      );
    }

    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("upsert_group_cart_item", {
      p_group_id: id,
      p_student_id: session.userId,
      p_menu_item_id: menuItemId,
      p_quantity: Math.floor(quantity),
    });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: mapRpcStatus(error.code) }
      );
    }

    return NextResponse.json({ result: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to update group cart item.",
      },
      { status: 500 }
    );
  }
}
