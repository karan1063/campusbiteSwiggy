import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";
import type { RestaurantRow } from "@/types/database";

export async function GET() {
  const session = await getServerSession();
  if (!session || session.role !== "restaurant") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("get_restaurant_by_owner", {
      p_owner_id: session.userId,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ restaurant: (data as RestaurantRow) ?? null });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load restaurant profile.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "restaurant") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      restaurantId?: string;
      name?: string;
      description?: string;
      cuisine?: string;
      address?: string;
      image_url?: string | null;
      contact_phone?: string;
      opening_hours?: string;
    };

    const restaurantId =
      typeof body.restaurantId === "string" ? body.restaurantId.trim() : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    if (!restaurantId || !name) {
      return NextResponse.json(
        { error: "Restaurant ID and name are required." },
        { status: 400 }
      );
    }

    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc(
      "update_restaurant_profile_by_id",
      {
        p_owner_id: session.userId,
        p_restaurant_id: restaurantId,
        p_name: name,
        p_description: body.description ?? "",
        p_cuisine: body.cuisine ?? "",
        p_address: body.address ?? "",
        p_image_url: body.image_url ?? "",
        p_contact_phone: body.contact_phone ?? "",
        p_opening_hours: body.opening_hours ?? "",
      }
    );

    if (error) {
      const status = error.code === "42501" ? 403 : 400;
      return NextResponse.json({ error: error.message }, { status });
    }

    return NextResponse.json({ restaurant: data as RestaurantRow });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to update restaurant profile.",
      },
      { status: 400 }
    );
  }
}
