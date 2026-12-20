import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: {
    restaurantId?: unknown;
    periodStart?: unknown;
    periodEnd?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const restaurantId =
    typeof body.restaurantId === "string" ? body.restaurantId.trim() : "";
  const periodStart =
    typeof body.periodStart === "string" ? body.periodStart.trim() : "";
  const periodEnd =
    typeof body.periodEnd === "string" ? body.periodEnd.trim() : "";

  if (!restaurantId || !periodStart || !periodEnd) {
    return NextResponse.json(
      { error: "Restaurant, periodStart, and periodEnd are required." },
      { status: 400 }
    );
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc(
      "create_restaurant_settlement",
      {
        p_admin_id: UUID_REGEX.test(session.userId) ? session.userId : null,
        p_restaurant_id: restaurantId,
        p_period_start: periodStart,
        p_period_end: periodEnd,
      }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ settlement: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to create settlement.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { settlementId?: unknown; nextStatus?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const settlementId =
    typeof body.settlementId === "string" ? body.settlementId.trim() : "";
  const nextStatus =
    typeof body.nextStatus === "string" ? body.nextStatus.trim() : "";

  if (!settlementId || !["approved", "paid"].includes(nextStatus)) {
    return NextResponse.json(
      { error: "Valid settlementId and nextStatus (approved|paid) required." },
      { status: 400 }
    );
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("update_settlement_status", {
      p_admin_id: UUID_REGEX.test(session.userId) ? session.userId : null,
      p_settlement_id: settlementId,
      p_next_status: nextStatus,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ settlement: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to update settlement status.",
      },
      { status: 500 }
    );
  }
}
