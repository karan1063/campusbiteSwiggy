import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

function mapRpcStatus(code?: string): number {
  if (code === "42501") return 403;
  if (code === "P0002") return 404;
  if (code === "22023" || code === "23505" || code === "P0001") return 400;
  return 500;
}

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code")?.trim() ?? "";

  if (!code) {
    return NextResponse.json(
      { error: "Invite code or group ID is required." },
      { status: 400 }
    );
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("preview_group_order", {
      p_code_or_id: code,
    });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: mapRpcStatus(error.code) }
      );
    }

    if (!data) {
      return NextResponse.json(
        { error: "Group not found for that invite code." },
        { status: 404 }
      );
    }

    return NextResponse.json({ preview: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to preview group order.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "student") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { codeOrId?: string };
    const codeOrId =
      typeof body.codeOrId === "string" ? body.codeOrId.trim() : "";

    if (!codeOrId) {
      return NextResponse.json(
        { error: "Invite code or group ID is required." },
        { status: 400 }
      );
    }

    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("join_group_order", {
      p_student_id: session.userId,
      p_code_or_id: codeOrId,
    });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: mapRpcStatus(error.code) }
      );
    }

    return NextResponse.json({ result: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to join group order.",
      },
      { status: 500 }
    );
  }
}
