import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";
import type { MenuItemRow } from "@/types/database";

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "restaurant") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const restaurantId = searchParams.get("restaurantId")?.trim() ?? "";
  if (!restaurantId) {
    return NextResponse.json(
      { error: "restaurantId query parameter is required." },
      { status: 400 }
    );
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc(
      "get_restaurant_menu_items_for_owner",
      {
        p_owner_id: session.userId,
        p_restaurant_id: restaurantId,
      }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ items: (data ?? []) as MenuItemRow[] });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to load menu items.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "restaurant") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      restaurantId?: string;
      name?: string;
      description?: string;
      price?: number | string;
      category?: string;
      imageUrl?: string | null;
      isAvailable?: boolean;
    };

    const restaurantId =
      typeof body.restaurantId === "string" ? body.restaurantId.trim() : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const price = Number(body.price);

    if (!restaurantId || !name || !Number.isFinite(price) || price <= 0) {
      return NextResponse.json(
        { error: "Valid restaurant, food name, and positive price are required." },
        { status: 400 }
      );
    }

    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("create_restaurant_menu_item", {
      p_owner_id: session.userId,
      p_restaurant_id: restaurantId,
      p_name: name,
      p_description: body.description ?? "",
      p_price: price,
      p_category: body.category ?? "Main Course",
      p_image_url: body.imageUrl ?? "",
      p_is_available: body.isAvailable ?? true,
    });

    if (error) {
      const status =
        error.code === "42501" ? 403 : error.code === "23505" ? 409 : 400;
      return NextResponse.json({ error: error.message }, { status });
    }

    return NextResponse.json({ item: data as MenuItemRow }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Unable to create menu item.",
      },
      { status: 400 }
    );
  }
}
