import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const search = searchParams.get("search")?.trim() || null;
  const status = searchParams.get("status")?.trim() || null;
  const limit = Number(searchParams.get("limit") ?? 20);
  const offset = Number(searchParams.get("offset") ?? 0);

  try {
    const supabase = createSupabasePublicServerClient();
    const [overviewRes, listRes] = await Promise.all([
      supabase.rpc("get_admin_subscription_overview"),
      supabase.rpc("admin_list_subscriptions", {
        p_search: search,
        p_status: status,
        p_limit: Number.isFinite(limit) ? limit : 20,
        p_offset: Number.isFinite(offset) ? offset : 0,
      }),
    ]);

    if (overviewRes.error || listRes.error) {
      return NextResponse.json(
        {
          error:
            overviewRes.error?.message ??
            listRes.error?.message ??
            "Failed to load subscriptions.",
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      overview: overviewRes.data,
      list: listRes.data,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load admin subscriptions.",
      },
      { status: 500 }
    );
  }
}
