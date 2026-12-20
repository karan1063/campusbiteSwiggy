import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

const ALLOWED_FEEDBACK = new Set([
  "like",
  "dislike",
  "not_interested",
  "hide",
  "clear",
]);

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { menuItemId?: unknown; feedbackType?: unknown };
  try {
    body = (await request.json()) as {
      menuItemId?: unknown;
      feedbackType?: unknown;
    };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const menuItemId =
    typeof body.menuItemId === "string" ? body.menuItemId.trim() : "";
  const feedbackType =
    typeof body.feedbackType === "string"
      ? body.feedbackType.trim().toLowerCase()
      : "";

  if (!UUID_REGEX.test(menuItemId)) {
    return NextResponse.json(
      { error: "Valid menuItemId is required" },
      { status: 400 }
    );
  }

  if (!ALLOWED_FEEDBACK.has(feedbackType)) {
    return NextResponse.json(
      { error: "Invalid feedbackType" },
      { status: 400 }
    );
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc(
      "record_recommendation_feedback",
      {
        p_student_id: session.userId,
        p_menu_item_id: menuItemId,
        p_feedback_type: feedbackType,
      }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to record recommendation feedback.",
      },
      { status: 500 }
    );
  }
}
