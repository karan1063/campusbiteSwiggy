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

  try {
    const supabase = createSupabasePublicServerClient();
    const [ownersRes, restRes] = await Promise.all([
      supabase.rpc("admin_list_owners", { p_search: search }),
      supabase
        .from("restaurants")
        .select("id, name, owner_id, approval_status")
        .order("name", { ascending: true }),
    ]);

    if (ownersRes.error) {
      return NextResponse.json(
        { error: ownersRes.error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      owners: Array.isArray(ownersRes.data) ? ownersRes.data : [],
      restaurants: restRes.data ?? [],
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load restaurant owners.",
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
      newOwnerId?: string;
    };

    const restaurantId =
      typeof body.restaurantId === "string" ? body.restaurantId.trim() : "";
    const newOwnerId =
      typeof body.newOwnerId === "string" ? body.newOwnerId.trim() : "";

    if (!restaurantId || !newOwnerId) {
      return NextResponse.json(
        { error: "Both restaurantId and newOwnerId are required." },
        { status: 400 }
      );
    }

    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc(
      "admin_reassign_restaurant_owner",
      {
        p_admin_id: session.userId,
        p_admin_name: session.fullName,
        p_restaurant_id: restaurantId,
        p_new_owner_id: newOwnerId,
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
            : "Failed to reassign restaurant ownership.",
      },
      { status: 500 }
    );
  }
}
