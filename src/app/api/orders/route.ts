import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { logEvent } from "@/lib/logging/logger";
import { checkRateLimit, getClientKey } from "@/lib/security/rate-limit";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";
import type { PaymentMethod, StudentOrderSummary } from "@/types/database";

interface PlaceOrderItemBody {
  menuItemId: string;
  quantity: number;
}

interface PlaceOrderBody {
  restaurantId: string;
  pickupSlotId: string;
  paymentMethod: PaymentMethod;
  idempotencyKey?: string;
  items: PlaceOrderItemBody[];
}

export async function GET() {
  const session = await getServerSession();
  if (!session || session.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const fullRes = await supabase.rpc("get_student_orders_full", {
      p_student_id: session.userId,
    });

    if (!fullRes.error) {
      return NextResponse.json({
        orders: (fullRes.data ?? []) as StudentOrderSummary[],
      });
    }

    // Fallback to Phase 5 get_student_orders if 004 migration hasn't been run yet
    const fallbackRes = await supabase.rpc("get_student_orders", {
      p_student_id: session.userId,
    });

    if (fallbackRes.error) {
      return NextResponse.json(
        { error: fallbackRes.error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      orders: (fallbackRes.data ?? []) as StudentOrderSummary[],
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to load student orders.",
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

  const rl = checkRateLimit(
    getClientKey(request, `orders_post:${session.userId}`),
    20,
    60_000
  );
  if (!rl.allowed) {
    logEvent("warn", "rate_limit_exceeded", {
      endpoint: "/api/orders",
      userId: session.userId,
    });
    return NextResponse.json(
      { error: "Too many order requests. Please slow down." },
      { status: 429 }
    );
  }

  try {
    const body = (await request.json()) as Partial<PlaceOrderBody> & {
      fulfilmentType?: "pickup" | "delivery";
      deliveryAddress?: string;
      couponCode?: string;
      redeemPoints?: number;
    };
    const fulfilmentType =
      body.fulfilmentType === "delivery" ? "delivery" : "pickup";
    const deliveryAddress =
      typeof body.deliveryAddress === "string"
        ? body.deliveryAddress.trim()
        : "";
    const couponCode =
      typeof body.couponCode === "string" ? body.couponCode.trim() : null;
    const redeemPoints = Math.max(
      0,
      Math.floor(Number(body.redeemPoints ?? 0))
    );
    const restaurantId =
      typeof body.restaurantId === "string" ? body.restaurantId.trim() : "";
    const pickupSlotId =
      typeof body.pickupSlotId === "string" ? body.pickupSlotId.trim() : "";
    const paymentMethod = body.paymentMethod;
    const idempotencyKey =
      typeof body.idempotencyKey === "string"
        ? body.idempotencyKey.trim()
        : "";
    const items = Array.isArray(body.items) ? body.items : [];

    if (
      !restaurantId ||
      !pickupSlotId ||
      (paymentMethod !== "upi_simulated" && paymentMethod !== "cash_on_pickup") ||
      items.length === 0
    ) {
      return NextResponse.json(
        {
          error:
            "Restaurant, pickup slot, valid demo payment method, and at least one item are required.",
        },
        { status: 400 }
      );
    }

    const rpcItems = items.map((item) => ({
      menu_item_id: item.menuItemId,
      quantity: Number(item.quantity),
    }));

    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("place_demo_order_v2", {
      p_student_id: session.userId,
      p_restaurant_id: restaurantId,
      p_pickup_slot_id: pickupSlotId,
      p_items: rpcItems,
      p_payment_method: paymentMethod,
      p_idempotency_key: idempotencyKey || null,
      p_coupon_code: couponCode || null,
      p_redeem_points: Number.isFinite(redeemPoints) ? redeemPoints : 0,
      p_fulfilment_type: fulfilmentType,
    });

    if (error) {
      const status =
        error.code === "P0001" || error.code === "22023" ? 409 : 400;
      return NextResponse.json({ error: error.message }, { status });
    }

    const created = Array.isArray(data) ? data[0] : data;
    if (!created || !created.order_id) {
      return NextResponse.json(
        { error: "Order could not be created." },
        { status: 500 }
      );
    }

    if (fulfilmentType === "delivery") {
      const delInitRes = await supabase.rpc("init_order_delivery", {
        p_order_id: created.order_id,
        p_delivery_address: deliveryAddress || "Campus Delivery Point",
      });
      if (delInitRes.error) {
        return NextResponse.json(
          { error: delInitRes.error.message },
          { status: 500 }
        );
      }
    }

    return NextResponse.json(
      {
        orderId: created.order_id as string,
        pickupCode: created.pickup_code as string,
        totalAmount: Number(created.total_amount),
        discountAmount: Number(created.discount_amount ?? 0),
        appliedCouponCode: (created.applied_coupon_code as string | null) ?? null,
        loyaltyPointsRedeemed: Number(created.loyalty_points_redeemed ?? 0),
        paymentStatus: created.payment_status as string,
        orderStatus: created.order_status as string,
        fulfilmentType,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Unable to place order.",
      },
      { status: 400 }
    );
  }
}
