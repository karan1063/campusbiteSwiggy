import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

function mapRpcStatus(code?: string): number {
  if (code === "42501") return 403;
  if (code === "P0002") return 404;
  if (code === "22023" || code === "23505" || code === "P0001") return 400;
  return 500;
}

export async function GET() {
  const session = await getServerSession();
  if (!session || session.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("get_student_groups", {
      p_student_id: session.userId,
    });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: mapRpcStatus(error.code) }
      );
    }

    return NextResponse.json({ groups: Array.isArray(data) ? data : [] });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to load group orders.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      groupName?: string;
      restaurantId?: string;
      pickupSlotId?: string;
      joinDeadline?: string;
      maxParticipants?: number;
    };

    const groupName =
      typeof body.groupName === "string" ? body.groupName.trim() : "";
    const restaurantId =
      typeof body.restaurantId === "string" ? body.restaurantId.trim() : "";
    const pickupSlotId =
      typeof body.pickupSlotId === "string" ? body.pickupSlotId.trim() : "";
    const joinDeadline =
      typeof body.joinDeadline === "string" ? body.joinDeadline.trim() : "";
    const maxParticipants = Number(body.maxParticipants ?? 10);

    if (
      !groupName ||
      !restaurantId ||
      !pickupSlotId ||
      !joinDeadline ||
      !Number.isFinite(maxParticipants)
    ) {
      return NextResponse.json(
        {
          error:
            "Group name, restaurant, pickup slot, joining deadline, and max participants are required.",
        },
        { status: 400 }
      );
    }

    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("create_group_order", {
      p_student_id: session.userId,
      p_group_name: groupName,
      p_restaurant_id: restaurantId,
      p_pickup_slot_id: pickupSlotId,
      p_join_deadline: joinDeadline,
      p_max_participants: Math.floor(maxParticipants),
    });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: mapRpcStatus(error.code) }
      );
    }

    return NextResponse.json({ group: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to create group order.",
      },
      { status: 500 }
    );
  }
}
