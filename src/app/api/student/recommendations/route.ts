import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

const ALLOWED_DIETARY = new Set(["any", "vegetarian", "non_vegetarian", "jain"]);
const ALLOWED_SPICE = new Set(["any", "spicy", "mild"]);

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const budgetParam = searchParams.get("budget")?.trim();
  const dietaryParam = searchParams.get("dietary")?.trim().toLowerCase() ?? null;
  const spiceParam = searchParams.get("spice")?.trim().toLowerCase() ?? null;
  const limitParam = Number(searchParams.get("limit") ?? 12);

  let budgetOverride: number | null = null;
  if (budgetParam && budgetParam.length > 0) {
    const parsed = Number(budgetParam);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 10000) {
      return NextResponse.json(
        { error: "Budget must be between 1 and 10000 INR" },
        { status: 400 }
      );
    }
    budgetOverride = parsed;
  }

  if (dietaryParam && !ALLOWED_DIETARY.has(dietaryParam)) {
    return NextResponse.json(
      { error: "Invalid dietary filter" },
      { status: 400 }
    );
  }

  if (spiceParam && !ALLOWED_SPICE.has(spiceParam)) {
    return NextResponse.json(
      { error: "Invalid spice filter" },
      { status: 400 }
    );
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("get_student_recommendations", {
      p_student_id: session.userId,
      p_budget_override: budgetOverride,
      p_dietary_override: dietaryParam,
      p_spice_override: spiceParam,
      p_limit: Number.isFinite(limitParam) ? Math.max(4, Math.min(limitParam, 24)) : 12,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    // Enforce strict budget cap across all dish sections when an explicit budget filter is selected
    if (budgetOverride !== null && data && typeof data === "object" && "sections" in data) {
      const payload = data as {
        sections?: Record<string, unknown>;
      };
      if (payload.sections) {
        for (const key of [
          "recommendedForYou",
          "basedOnPreviousOrders",
          "withinYourBudget",
          "similarMealsYouMayLike",
          "trendingOnCampus",
        ]) {
          const list = payload.sections[key];
          if (Array.isArray(list)) {
            payload.sections[key] = list.filter(
              (item) =>
                typeof item === "object" &&
                item !== null &&
                Number((item as { price?: unknown }).price) <= budgetOverride
            );
          }
        }
      }
    }

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load recommendations.",
      },
      { status: 500 }
    );
  }
}
