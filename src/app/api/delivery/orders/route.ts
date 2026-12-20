import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function GET() {
  const session = await getServerSession();
  if (!session || session.role !== "delivery") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc(
      "delivery_partner_list_orders",
      { p_partner_id: session.userId }
    );

    if (error) {
      const status = error.code === "42501" ? 403 : 500;
      return NextResponse.json({ error: error.message }, { status });
    }

    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load delivery orders.",
      },
      { status: 500 }
    );
  }
}
