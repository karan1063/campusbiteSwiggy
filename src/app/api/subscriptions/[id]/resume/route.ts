import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session || session.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("resume_student_subscription", {
      p_subscription_id: id,
      p_student_id: session.userId,
    });

    if (error) {
      const status =
        error.code === "P0002" ? 404 : error.code === "22023" ? 409 : 400;
      return NextResponse.json({ error: error.message }, { status });
    }

    return NextResponse.json({ subscription: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Unable to resume subscription.",
      },
      { status: 400 }
    );
  }
}
