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
    commissionPercent?: unknown;
    effectiveFrom?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const restaurantId =
    typeof body.restaurantId === "string" && body.restaurantId.trim().length > 0
      ? body.restaurantId.trim()
      : null;
  const commissionPercent = Number(body.commissionPercent);
  const effectiveFrom =
    typeof body.effectiveFrom === "string" && body.effectiveFrom.trim().length > 0
      ? body.effectiveFrom.trim()
      : null;

  if (!Number.isFinite(commissionPercent) || commissionPercent < 0 || commissionPercent > 50) {
    return NextResponse.json(
      { error: "Commission percent must be between 0 and 50." },
      { status: 400 }
    );
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("upsert_commission_rule", {
      p_admin_id: UUID_REGEX.test(session.userId) ? session.userId : null,
      p_restaurant_id: restaurantId,
      p_commission_percent: commissionPercent,
      p_effective_from: effectiveFrom,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ rule: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to save commission rule.",
      },
      { status: 500 }
    );
  }
}
