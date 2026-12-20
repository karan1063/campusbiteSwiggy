import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function GET() {
  const session = await getServerSession();
  if (!session || session.role !== "restaurant") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const [couponsRes, restRes] = await Promise.all([
      supabase.rpc("get_restaurant_coupons", { p_owner_id: session.userId }),
      supabase
        .from("restaurants")
        .select("id, name")
        .eq("owner_id", session.userId)
        .order("name", { ascending: true }),
    ]);

    if (couponsRes.error) {
      return NextResponse.json(
        { error: couponsRes.error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      offers: Array.isArray(couponsRes.data) ? couponsRes.data : [],
      restaurants: restRes.data ?? [],
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load restaurant offers.",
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

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const restaurantId =
    typeof body.restaurantId === "string" ? body.restaurantId.trim() : "";
  const code = typeof body.code === "string" ? body.code.trim() : "";
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  const discountType =
    body.discountType === "flat" ? "flat" : "percentage";
  const discountValue = Number(body.discountValue ?? 0);
  const maxDiscountCap =
    body.maxDiscountCap !== null &&
    body.maxDiscountCap !== undefined &&
    body.maxDiscountCap !== ""
      ? Number(body.maxDiscountCap)
      : null;
  const minOrderAmount = Math.max(0, Number(body.minOrderAmount ?? 0));
  const totalLimit =
    body.totalLimit !== null &&
    body.totalLimit !== undefined &&
    body.totalLimit !== ""
      ? Math.max(1, Math.floor(Number(body.totalLimit)))
      : null;
  const perStudentLimit = Math.max(
    1,
    Math.floor(Number(body.perStudentLimit ?? 1))
  );
  const expiresAt =
    typeof body.expiresAt === "string" && body.expiresAt.trim().length > 0
      ? body.expiresAt.trim()
      : null;
  const isActive = body.isActive !== false;
  const couponId =
    typeof body.couponId === "string" && body.couponId.trim().length > 0
      ? body.couponId.trim()
      : null;

  if (!restaurantId || !code || !title || !Number.isFinite(discountValue) || discountValue <= 0) {
    return NextResponse.json(
      { error: "Restaurant, code, title, and valid discount value are required." },
      { status: 400 }
    );
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("upsert_restaurant_coupon", {
      p_owner_id: session.userId,
      p_restaurant_id: restaurantId,
      p_code: code,
      p_title: title,
      p_description: description,
      p_discount_type: discountType,
      p_discount_value: discountValue,
      p_max_discount_cap: maxDiscountCap,
      p_min_order_amount: minOrderAmount,
      p_total_limit: totalLimit,
      p_per_student_limit: perStudentLimit,
      p_expires_at: expiresAt,
      p_is_active: isActive,
      p_coupon_id: couponId,
    });

    if (error) {
      const status = error.code === "42501" ? 403 : 400;
      return NextResponse.json({ error: error.message }, { status });
    }

    return NextResponse.json({ offer: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to save restaurant offer.",
      },
      { status: 500 }
    );
  }
}
