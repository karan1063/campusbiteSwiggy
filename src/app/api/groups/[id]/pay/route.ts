import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

function mapRpcStatus(code?: string): number {
  if (code === "42501") return 403;
  if (code === "P0002") return 404;
  if (code === "22023" || code === "23505") return 400;
  return 500;
}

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
    const body = (await request.json()) as { paymentMethod?: string };
    const paymentMethod =
      typeof body.paymentMethod === "string" ? body.paymentMethod.trim() : "";

    if (
      paymentMethod !== "upi_simulated" &&
      paymentMethod !== "cash_on_pickup"
    ) {
      return NextResponse.json(
        { error: "Valid simulated payment method is required." },
        { status: 400 }
      );
    }

    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("pay_group_participant_share", {
      p_group_id: id,
      p_student_id: session.userId,
      p_payment_method: paymentMethod,
    });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: mapRpcStatus(error.code) }
      );
    }

    return NextResponse.json({ member: data });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to record participant payment.",
      },
      { status: 500 }
    );
  }
}
