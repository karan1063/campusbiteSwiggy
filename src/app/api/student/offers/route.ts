import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function GET() {
  const session = await getServerSession();
  if (!session || session.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const [offersRes, loyaltyRes] = await Promise.all([
      supabase.rpc("get_smart_offer_recommendations", {
        p_student_id: session.userId,
      }),
      supabase.rpc("get_student_loyalty_and_referrals", {
        p_student_id: session.userId,
      }),
    ]);

    if (offersRes.error) {
      return NextResponse.json(
        { error: offersRes.error.message },
        { status: 500 }
      );
    }
    if (loyaltyRes.error) {
      return NextResponse.json(
        { error: loyaltyRes.error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      offers: Array.isArray(offersRes.data) ? offersRes.data : [],
      loyalty: loyaltyRes.data ?? null,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to load student offers.",
      },
      { status: 500 }
    );
  }
}
