import Link from "next/link";
import { FoodPreferencesPanel } from "@/features/student/components/FoodPreferencesPanel";
import { requireRole } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";
import type { StudentFoodPreferences } from "@/types/recommendations";

export const instant = false;

export default async function StudentPreferencesPage() {
  const session = await requireRole("student");
  const supabase = createSupabasePublicServerClient();
  const { data } = await supabase.rpc("get_student_food_preferences", {
    p_student_id: session.userId,
  });

  const initialPreferences: StudentFoodPreferences = (data as StudentFoodPreferences) ?? {
    student_id: session.userId,
    dietary_preference: "any",
    spice_preference: "any",
    preferred_cuisines: [],
    preferred_categories: [],
    max_budget_inr: null,
    excluded_ingredients: [],
    is_configured: false,
    updated_at: null,
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/student"
            className="text-xs font-semibold text-cb-orange hover:underline"
          >
            &larr; Back to Student Dashboard
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-cb-navy">
            Food &amp; Recommendation Preferences
          </h1>
          <p className="text-xs text-cb-navy/65">
            Personalize your CampusBite meal discovery for {session.fullName}.
          </p>
        </div>
      </div>

      <FoodPreferencesPanel initialPreferences={initialPreferences} />
    </div>
  );
}
