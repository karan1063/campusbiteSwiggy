import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session || session.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    let pauseUntil: string | null = null;
    try {
      const body = (await request.json()) as { pauseUntil?: string | null };
      if (typeof body.pauseUntil === "string" && body.pauseUntil.trim()) {
        pauseUntil = body.pauseUntil.trim();
      }
    } catch {
      // Optional body
    }

    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("pause_student_subscription", {
      p_subscription_id: id,
      p_student_id: session.userId,
      p_pause_until: pauseUntil,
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
          err instanceof Error ? err.message : "Unable to pause subscription.",
      },
      { status: 400 }
    );
  }
}
