import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function GET() {
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("admin_list_delivery_partners");
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ partners: Array.isArray(data) ? data : [] });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load delivery partners.",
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
    const body = (await request.json()) as {
      orderId?: string;
      partnerId?: string;
    };
    const orderId =
      typeof body.orderId === "string" ? body.orderId.trim() : "";
    const partnerId =
      typeof body.partnerId === "string" ? body.partnerId.trim() : "";

    if (!orderId || !partnerId) {
      return NextResponse.json(
        { error: "orderId and partnerId are required." },
        { status: 400 }
      );
    }

    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc(
      "admin_assign_delivery_partner",
      {
        p_admin_id: session.userId,
        p_order_id: orderId,
        p_partner_id: partnerId,
      }
    );

    if (error) {
      const status =
        error.code === "P0002" ? 404 : error.code === "22023" ? 400 : 500;
      return NextResponse.json({ error: error.message }, { status });
    }

    return NextResponse.json({ assignment: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to assign delivery partner.",
      },
      { status: 500 }
    );
  }
}
