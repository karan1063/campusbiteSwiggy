import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";
import type {
  PaymentMethod,
  StudentSubscriptionFull,
  SubscriptionPlanRow,
} from "@/types/database";

export async function GET() {
  const session = await getServerSession();
  if (!session || session.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const [plansRes, subsRes] = await Promise.all([
      supabase.rpc("get_available_subscription_plans"),
      supabase.rpc("get_student_subscriptions_full", {
        p_student_id: session.userId,
      }),
    ]);

    if (plansRes.error) {
      return NextResponse.json(
        { error: plansRes.error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      plans: (plansRes.data ?? []) as SubscriptionPlanRow[],
      subscriptions: (subsRes.data ?? []) as StudentSubscriptionFull[],
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load subscriptions.",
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
      planId?: string;
      pickupSlotId?: string;
      startDate?: string;
      paymentMethod?: PaymentMethod;
      idempotencyKey?: string;
    };

    const planId = typeof body.planId === "string" ? body.planId.trim() : "";
    const pickupSlotId =
      typeof body.pickupSlotId === "string" ? body.pickupSlotId.trim() : "";
    const startDate =
      typeof body.startDate === "string" ? body.startDate.trim() : "";
    const paymentMethod = body.paymentMethod;
    const idempotencyKey =
      typeof body.idempotencyKey === "string"
        ? body.idempotencyKey.trim()
        : "";

    if (
      !planId ||
      !pickupSlotId ||
      !startDate ||
      (paymentMethod !== "upi_simulated" && paymentMethod !== "cash_on_pickup")
    ) {
      return NextResponse.json(
        {
          error:
            "Plan, pickup slot, start date, and valid demo payment method are required.",
        },
        { status: 400 }
      );
    }

    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("create_student_subscription", {
      p_student_id: session.userId,
      p_plan_id: planId,
      p_pickup_slot_id: pickupSlotId,
      p_start_date: startDate,
      p_payment_method: paymentMethod,
      p_idempotency_key: idempotencyKey || null,
    });

    if (error) {
      const status =
        error.code === "P0001" || error.code === "22023" ? 409 : 400;
      return NextResponse.json({ error: error.message }, { status });
    }

    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to create subscription.",
      },
      { status: 400 }
    );
  }
}
