import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "restaurant") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      itemIds?: string[];
      isAvailable?: boolean;
    };

    const itemIds = Array.isArray(body.itemIds)
      ? body.itemIds.filter((id) => typeof id === "string" && id.trim())
      : [];

    if (itemIds.length === 0 || typeof body.isAvailable !== "boolean") {
      return NextResponse.json(
        { error: "Select at least one menu item and target availability." },
        { status: 400 }
      );
    }

    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc(
      "bulk_update_menu_availability",
      {
        p_owner_id: session.userId,
        p_item_ids: itemIds,
        p_is_available: body.isAvailable,
      }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ updatedCount: Number(data ?? 0) });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to perform bulk update.",
      },
      { status: 400 }
    );
  }
}
