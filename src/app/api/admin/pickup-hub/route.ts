import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date")?.trim() || null;
  const restaurantId = searchParams.get("restaurantId")?.trim() || null;
  const slotId = searchParams.get("slotId")?.trim() || null;
  const status = searchParams.get("status")?.trim() || null;
  const passType = searchParams.get("passType")?.trim() || null;

  try {
    const supabase = createSupabasePublicServerClient();
    const [hubRes, restRes] = await Promise.all([
      supabase.rpc("get_pickup_hub_dashboard", {
        p_date: date,
        p_restaurant_id: restaurantId,
        p_slot_id: slotId,
        p_status: status,
        p_pass_type: passType,
      }),
      supabase
        .from("restaurants")
        .select("id, name")
        .order("name", { ascending: true }),
    ]);

    if (hubRes.error) {
      return NextResponse.json({ error: hubRes.error.message }, { status: 500 });
    }

    return NextResponse.json({
      dashboard: hubRes.data,
      restaurants: restRes.data ?? [],
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load pickup hub dashboard.",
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
      action?: "update_hub" | "update_slot" | "mark_available";
      hubName?: string;
      location?: string;
      instructions?: string;
      slotId?: string;
      capacity?: number;
      isActive?: boolean;
      passId?: string;
    };

    const supabase = createSupabasePublicServerClient();

    if (body.action === "update_hub") {
      const { data, error } = await supabase.rpc("admin_manage_pickup_hub", {
        p_admin_id: session.userId,
        p_hub_name: body.hubName ?? "",
        p_location: body.location ?? "",
        p_instructions: body.instructions ?? "",
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ hub: data });
    }

    if (body.action === "update_slot") {
      const { data, error } = await supabase.rpc("admin_manage_pickup_slot", {
        p_slot_id: body.slotId ?? "",
        p_capacity: Number(body.capacity ?? 0),
        p_is_active: body.isActive !== false,
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ slot: data });
    }

    if (body.action === "mark_available") {
      const { data, error } = await supabase.rpc("hub_mark_order_available", {
        p_staff_id: session.userId,
        p_staff_role: session.role,
        p_pass_id: body.passId ?? "",
      });
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 400 });
      }
      return NextResponse.json({ pass: data });
    }

    return NextResponse.json({ error: "Invalid action." }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to update pickup hub.",
      },
      { status: 500 }
    );
  }
}
