import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";
import type { MealType, SubscriptionPlanRow } from "@/types/database";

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
    const [plansRes, summaryRes] = await Promise.all([
      supabase.rpc("get_owner_subscription_plans", {
        p_owner_id: session.userId,
        p_restaurant_id: restaurantId,
      }),
      supabase.rpc("get_restaurant_subscription_summary", {
        p_owner_id: session.userId,
        p_restaurant_id: restaurantId,
      }),
    ]);

    if (summaryRes.error) {
      const status = summaryRes.error.code === "42501" ? 403 : 400;
      return NextResponse.json(
        { error: summaryRes.error.message },
        { status }
      );
    }

    return NextResponse.json({
      plans: (plansRes.data ?? []) as SubscriptionPlanRow[],
      summary: summaryRes.data,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load restaurant subscriptions.",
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
      planId?: string | null;
      name?: string;
      description?: string;
      mealType?: MealType;
      durationDays?: number;
      price?: number | string;
      supportedOptions?: string;
      isActive?: boolean;
    };

    const restaurantId =
      typeof body.restaurantId === "string" ? body.restaurantId.trim() : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const price = Number(body.price);
    const durationDays = Number(body.durationDays ?? 30);

    if (!restaurantId || !name || !Number.isFinite(price) || price <= 0) {
      return NextResponse.json(
        { error: "Restaurant, plan name, and positive price are required." },
        { status: 400 }
      );
    }

    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc(
      "upsert_owner_subscription_plan",
      {
        p_owner_id: session.userId,
        p_restaurant_id: restaurantId,
        p_plan_id: body.planId ?? null,
        p_name: name,
        p_description: body.description ?? "",
        p_meal_type: body.mealType ?? "lunch",
        p_duration_days: durationDays,
        p_price: price,
        p_supported_options: body.supportedOptions ?? "Standard Campus Dabba",
        p_is_active: body.isActive ?? true,
      }
    );

    if (error) {
      const status = error.code === "42501" ? 403 : 400;
      return NextResponse.json({ error: error.message }, { status });
    }

    return NextResponse.json(
      { plan: data as SubscriptionPlanRow },
      { status: body.planId ? 200 : 201 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to save subscription plan.",
      },
      { status: 400 }
    );
  }
}
