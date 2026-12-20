import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category")?.trim() || null;
  const limit = Number(searchParams.get("limit") ?? 40);

  try {
    const supabase = createSupabasePublicServerClient();
    if (!UUID_REGEX.test(session.userId)) {
      const { data: annData } = await supabase
        .from("admin_announcements")
        .select("id, title, message, target_role, starts_at, expires_at, created_at")
        .eq("is_active", true)
        .in("target_role", ["all", session.role])
        .order("created_at", { ascending: false })
        .limit(10);
      return NextResponse.json({
        notifications: [],
        unreadCount: 0,
        announcements: annData ?? [],
      });
    }

    const { data, error } = await supabase.rpc("get_user_notifications", {
      p_user_id: session.userId,
      p_category: category,
      p_limit: Number.isFinite(limit) ? limit : 40,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const payload = (data ?? {}) as {
      notifications?: unknown[];
      unread_count?: number;
      announcements?: unknown[];
    };

    return NextResponse.json({
      notifications: payload.notifications ?? [],
      unreadCount: payload.unread_count ?? 0,
      announcements: payload.announcements ?? [],
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load notifications.",
      },
      { status: 500 }
    );
  }
}
