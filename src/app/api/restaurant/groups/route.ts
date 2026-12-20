import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

function mapRpcStatus(code?: string): number {
  if (code === "42501") return 403;
  if (code === "P0002") return 404;
  if (code === "22023" || code === "23505") return 400;
  return 500;
}

export async function GET() {
  const session = await getServerSession();
  if (!session || session.role !== "restaurant") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = createSupabasePublicServerClient();

    const [ordersRes, restRes] = await Promise.all([
      supabase.rpc("get_restaurant_group_orders", {
        p_owner_id: session.userId,
      }),
      supabase
        .from("restaurants")
        .select("id, name, is_active")
        .eq("owner_id", session.userId)
        .order("name", { ascending: true }),
    ]);

    if (ordersRes.error) {
      return NextResponse.json(
        { error: ordersRes.error.message },
        { status: mapRpcStatus(ordersRes.error.code) }
      );
    }

    const ownedRestaurants = restRes.data ?? [];
    const restaurantIds = ownedRestaurants.map((r) => r.id);

    let discountRules: unknown[] = [];
    if (restaurantIds.length > 0) {
      const rulesRes = await supabase
        .from("group_discount_rules")
        .select("*")
        .in("restaurant_id", restaurantIds)
        .order("min_meals", { ascending: true });

      if (!rulesRes.error) {
        discountRules = rulesRes.data ?? [];
      }
    }

    return NextResponse.json({
      groupOrders: Array.isArray(ordersRes.data) ? ordersRes.data : [],
      restaurants: ownedRestaurants,
      discountRules,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load restaurant group orders.",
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
      ruleName?: string;
      minMeals?: number;
      discountPercent?: number;
      isActive?: boolean;
    };

    const restaurantId =
      typeof body.restaurantId === "string" ? body.restaurantId.trim() : "";
    const ruleName =
      typeof body.ruleName === "string" ? body.ruleName.trim() : "";
    const minMeals = Number(body.minMeals ?? 0);
    const discountPercent = Number(body.discountPercent ?? 0);
    const isActive = body.isActive !== false;

    if (
      !restaurantId ||
      !ruleName ||
      !Number.isFinite(minMeals) ||
      minMeals < 2 ||
      !Number.isFinite(discountPercent) ||
      discountPercent <= 0 ||
      discountPercent > 50
    ) {
      return NextResponse.json(
        {
          error:
            "Restaurant, rule name, min meals (>= 2), and discount percent (1–50%) are required.",
        },
        { status: 400 }
      );
    }

    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("upsert_group_discount_rule", {
      p_owner_id: session.userId,
      p_restaurant_id: restaurantId,
      p_rule_name: ruleName,
      p_min_meals: Math.floor(minMeals),
      p_discount_percent: discountPercent,
      p_is_active: isActive,
    });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: mapRpcStatus(error.code) }
      );
    }

    return NextResponse.json({ rule: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to save discount rule.",
      },
      { status: 500 }
    );
  }
}
