import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action")?.trim() || null;
  const limit = Number(searchParams.get("limit") ?? 25);
  const offset = Number(searchParams.get("offset") ?? 0);

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("admin_list_activity_logs", {
      p_action: action,
      p_limit: Number.isFinite(limit) ? limit : 25,
      p_offset: Number.isFinite(offset) ? offset : 0,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ result: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load activity logs.",
      },
      { status: 500 }
    );
  }
}
