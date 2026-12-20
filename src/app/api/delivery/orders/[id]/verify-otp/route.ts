import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getServerSession();
  if (!session || session.role !== "delivery") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  try {
    const body = (await request.json()) as { otp?: string };
    const otp = typeof body.otp === "string" ? body.otp.trim() : "";

    if (!/^\d{6}$/.test(otp)) {
      return NextResponse.json(
        { error: "A valid 6-digit delivery OTP is required." },
        { status: 400 }
      );
    }

    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("delivery_partner_verify_otp", {
      p_partner_id: session.userId,
      p_order_id: id,
      p_otp: otp,
    });

    if (error) {
      const status =
        error.code === "42501"
          ? 403
          : error.code === "P0002"
          ? 404
          : error.code === "42901"
          ? 429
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
            : "Failed to verify delivery OTP.",
      },
      { status: 500 }
    );
  }
}
