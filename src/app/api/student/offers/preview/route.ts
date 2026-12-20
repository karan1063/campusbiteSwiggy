import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: {
    restaurantId?: unknown;
    items?: unknown;
    couponCode?: unknown;
    redeemPoints?: unknown;
    fulfilmentType?: unknown;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const restaurantId =
    typeof body.restaurantId === "string" ? body.restaurantId.trim() : "";
  const items = Array.isArray(body.items) ? body.items : [];
  const couponCode =
    typeof body.couponCode === "string" ? body.couponCode.trim() : null;
  const redeemPoints = Math.max(0, Math.floor(Number(body.redeemPoints ?? 0)));
  const fulfilmentType =
    body.fulfilmentType === "delivery" ? "delivery" : "pickup";

  if (!restaurantId || items.length === 0) {
    return NextResponse.json(
      { error: "Restaurant and cart items are required." },
      { status: 400 }
    );
  }

  const rpcItems = items.map((item) => {
    const row = item as { menuItemId?: unknown; quantity?: unknown };
    return {
      menu_item_id: String(row.menuItemId ?? ""),
      quantity: Math.max(1, Number(row.quantity ?? 1)),
    };
  });

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("preview_checkout_offers", {
      p_student_id: session.userId,
      p_restaurant_id: restaurantId,
      p_items: rpcItems,
      p_coupon_code: couponCode || null,
      p_redeem_points: Number.isFinite(redeemPoints) ? redeemPoints : 0,
      p_fulfilment_type: fulfilmentType,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ preview: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to preview checkout offers.",
      },
      { status: 500 }
    );
  }
}
