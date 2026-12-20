import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function GET() {
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("get_admin_offers_analytics");
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load admin offers analytics.",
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

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const code =
    typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const description =
    typeof body.description === "string" ? body.description.trim() : "";
  const discountType =
    body.discountType === "flat" || body.discountType === "free_delivery"
      ? body.discountType
      : "percentage";
  const discountValue = Number(body.discountValue ?? 0);
  const maxDiscountCap =
    body.maxDiscountCap !== null &&
    body.maxDiscountCap !== undefined &&
    body.maxDiscountCap !== ""
      ? Number(body.maxDiscountCap)
      : null;
  const minOrderAmount = Math.max(0, Number(body.minOrderAmount ?? 0));
  const campaignScope =
    typeof body.campaignScope === "string" &&
    [
      "platform",
      "restaurant",
      "first_order",
      "subscription",
      "group_order",
    ].includes(body.campaignScope)
      ? body.campaignScope
      : "platform";
  const fundingSource =
    body.fundingSource === "restaurant" || body.fundingSource === "shared"
      ? body.fundingSource
      : "platform";
  const restaurantId =
    typeof body.restaurantId === "string" && body.restaurantId.trim().length > 0
      ? body.restaurantId.trim()
      : null;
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

  if (!code || code.length < 3 || !title || !Number.isFinite(discountValue) || discountValue < 0) {
    return NextResponse.json(
      { error: "Valid campaign code, title, and discount value are required." },
      { status: 400 }
    );
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase
      .from("coupons")
      .insert({
        code,
        title,
        description,
        discount_type: discountType,
        discount_value: discountValue,
        max_discount_cap: maxDiscountCap,
        min_order_amount: minOrderAmount,
        campaign_scope: campaignScope,
        funding_source: fundingSource,
        restaurant_id: restaurantId,
        created_by: session.userId,
        total_redemption_limit: totalLimit,
        per_student_limit: perStudentLimit,
        expires_at: expiresAt,
        is_active: isActive,
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ campaign: data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to create campaign.",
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

  let body: { id?: unknown; isActive?: unknown };
  try {
    body = (await request.json()) as { id?: unknown; isActive?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (!id || typeof body.isActive !== "boolean") {
    return NextResponse.json(
      { error: "Campaign id and boolean isActive are required." },
      { status: 400 }
    );
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase
      .from("coupons")
      .update({ is_active: body.isActive, updated_at: new Date().toISOString() })
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ campaign: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to update campaign.",
      },
      { status: 500 }
    );
  }
}
