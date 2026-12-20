import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const startDate = searchParams.get("startDate")?.trim() || null;
  const endDate = searchParams.get("endDate")?.trim() || null;
  const restaurantId = searchParams.get("restaurantId")?.trim() || null;
  const format = searchParams.get("format")?.trim() || "json";

  try {
    const supabase = createSupabasePublicServerClient();
    const [finRes, restRes] = await Promise.all([
      supabase.rpc("get_admin_financial_overview", {
        p_start_date: startDate,
        p_end_date: endDate,
        p_restaurant_id: restaurantId,
      }),
      supabase
        .from("restaurants")
        .select("id, name")
        .order("name", { ascending: true }),
    ]);

    if (finRes.error) {
      return NextResponse.json(
        { error: finRes.error.message },
        { status: 500 }
      );
    }

    if (format === "csv") {
      const ledger = ((finRes.data as { ledger?: Array<Record<string, unknown>> })?.ledger ?? []);
      const header = "created_at,tx_type,restaurant_name,amount,funding_source,commission_rate_applied,is_simulated,notes";
      const rows = ledger.map((row) =>
        [
          row.created_at ?? "",
          row.tx_type ?? "",
          `"${String(row.restaurant_name ?? "").replaceAll('"', '""')}"`,
          row.amount ?? 0,
          row.funding_source ?? "",
          row.commission_rate_applied ?? "",
          row.is_simulated ?? true,
          `"${String(row.notes ?? "").replaceAll('"', '""')}"`,
        ].join(",")
      );
      const csv = [header, ...rows].join("\n");
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="campusbite-financial-ledger.csv"',
        },
      });
    }

    return NextResponse.json({
      ...(finRes.data as Record<string, unknown>),
      restaurants: restRes.data ?? [],
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load financial overview.",
      },
      { status: 500 }
    );
  }
}
