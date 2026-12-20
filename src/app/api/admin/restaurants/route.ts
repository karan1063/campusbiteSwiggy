import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim() || null;
  const approvalStatus = searchParams.get("approvalStatus")?.trim() || null;
  const limit = Number(searchParams.get("limit") ?? 20);
  const offset = Number(searchParams.get("offset") ?? 0);

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("admin_list_restaurants", {
      p_search: search,
      p_approval_status: approvalStatus,
      p_limit: Number.isFinite(limit) ? limit : 20,
      p_offset: Number.isFinite(offset) ? offset : 0,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ result: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to load restaurants.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      restaurantId?: string;
      action?: string;
      reason?: string;
    };

    const restaurantId =
      typeof body.restaurantId === "string" ? body.restaurantId.trim() : "";
    const action = typeof body.action === "string" ? body.action.trim() : "";
    const reason = typeof body.reason === "string" ? body.reason.trim() : null;

    if (
      !restaurantId ||
      !["approve", "reject", "suspend", "reactivate"].includes(action)
    ) {
      return NextResponse.json(
        {
          error:
            "Valid restaurantId and action (approve, reject, suspend, reactivate) are required.",
        },
        { status: 400 }
      );
    }

    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc(
      "admin_update_restaurant_status",
      {
        p_admin_id: session.userId,
        p_admin_name: session.fullName,
        p_restaurant_id: restaurantId,
        p_action: action,
        p_reason: reason,
      }
    );

    if (error) {
      const status =
        error.code === "P0002" ? 404 : error.code === "22023" ? 400 : 500;
      return NextResponse.json({ error: error.message }, { status });
    }

    return NextResponse.json({ restaurant: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to update restaurant status.",
      },
      { status: 500 }
    );
  }
}
