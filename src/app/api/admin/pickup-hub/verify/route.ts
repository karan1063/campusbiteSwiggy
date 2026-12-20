import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const tokenOrRef = searchParams.get("token")?.trim() ?? "";
  if (!tokenOrRef) {
    return NextResponse.json(
      { error: "QR token or pickup reference is required." },
      { status: 400 }
    );
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("verify_pickup_pass_preview", {
      p_staff_id: session.userId,
      p_staff_role: session.role,
      p_token_or_ref: tokenOrRef,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ verification: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to preview pickup pass.",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { tokenOrRef?: string };
    const tokenOrRef =
      typeof body.tokenOrRef === "string" ? body.tokenOrRef.trim() : "";

    if (!tokenOrRef) {
      return NextResponse.json(
        { error: "QR token or pickup reference is required." },
        { status: 400 }
      );
    }

    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("collect_pickup_pass_atomic", {
      p_staff_id: session.userId,
      p_staff_role: session.role,
      p_token_or_ref: tokenOrRef,
    });

    if (error) {
      const status =
        error.code === "42501"
          ? 403
          : error.code === "P0002"
          ? 404
          : error.code === "22023"
          ? 400
          : 500;
      return NextResponse.json({ error: error.message }, { status });
    }

    return NextResponse.json({ result: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to verify and collect pickup pass.",
      },
      { status: 500 }
    );
  }
}
