import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { referralCode?: unknown };
  try {
    body = (await request.json()) as { referralCode?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const referralCode =
    typeof body.referralCode === "string" ? body.referralCode.trim() : "";

  if (!referralCode) {
    return NextResponse.json(
      { error: "Referral code is required." },
      { status: 400 }
    );
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("claim_referral_code", {
      p_student_id: session.userId,
      p_referral_code: referralCode,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to claim referral code.",
      },
      { status: 500 }
    );
  }
}
