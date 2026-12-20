import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

const ALLOWED_DIETARY = new Set(["any", "vegetarian", "non_vegetarian", "jain"]);
const ALLOWED_SPICE = new Set(["any", "spicy", "mild"]);

function sanitizeStringArray(input: unknown, maxItems = 15): string[] {
  if (!Array.isArray(input)) return [];
  const cleaned = input
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.trim().slice(0, 40))
    .filter((v) => v.length > 0);
  return Array.from(new Set(cleaned)).slice(0, maxItems);
}

export async function GET() {
  const session = await getServerSession();
  if (!session || session.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("get_student_food_preferences", {
      p_student_id: session.userId,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ preferences: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load food preferences.",
      },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const dietary =
    typeof body.dietary_preference === "string"
      ? body.dietary_preference.trim().toLowerCase()
      : "any";
  const spice =
    typeof body.spice_preference === "string"
      ? body.spice_preference.trim().toLowerCase()
      : "any";

  if (!ALLOWED_DIETARY.has(dietary)) {
    return NextResponse.json(
      { error: "Invalid dietary preference" },
      { status: 400 }
    );
  }
  if (!ALLOWED_SPICE.has(spice)) {
    return NextResponse.json(
      { error: "Invalid spice preference" },
      { status: 400 }
    );
  }

  let maxBudget: number | null = null;
  if (body.max_budget_inr !== null && body.max_budget_inr !== undefined && body.max_budget_inr !== "") {
    const parsed = Number(body.max_budget_inr);
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 10000) {
      return NextResponse.json(
        { error: "Budget must be between 1 and 10000 INR" },
        { status: 400 }
      );
    }
    maxBudget = parsed;
  }

  const preferredCuisines = sanitizeStringArray(body.preferred_cuisines);
  const preferredCategories = sanitizeStringArray(body.preferred_categories);
  const excludedIngredients = sanitizeStringArray(body.excluded_ingredients, 20);

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc(
      "upsert_student_food_preferences",
      {
        p_student_id: session.userId,
        p_dietary_preference: dietary,
        p_spice_preference: spice,
        p_preferred_cuisines: preferredCuisines,
        p_preferred_categories: preferredCategories,
        p_max_budget_inr: maxBudget,
        p_excluded_ingredients: excludedIngredients,
      }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ preferences: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to save food preferences.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const session = await getServerSession();
  if (!session || session.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc(
      "reset_student_food_preferences",
      {
        p_student_id: session.userId,
      }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ preferences: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to reset food preferences.",
      },
      { status: 500 }
    );
  }
}
