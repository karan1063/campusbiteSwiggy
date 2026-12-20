import { NextResponse } from "next/server";
import { getExternalNotificationProviderStatuses } from "@/lib/notifications/providers";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function GET() {
  const configured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  );
  let dbHealthy = false;
  let dbError: string | null = null;

  if (configured) {
    try {
      const supabase = createSupabasePublicServerClient();
      const { error } = await supabase
        .from("restaurants")
        .select("id", { count: "exact", head: true });
      if (error) {
        dbError = error.message;
      } else {
        dbHealthy = true;
      }
    } catch (err) {
      dbError = err instanceof Error ? err.message : "Database check failed.";
    }
  }

  return NextResponse.json(
    {
      status: configured && dbHealthy ? "healthy" : "degraded",
      timestamp: new Date().toISOString(),
      supabaseConfigured: configured,
      databaseReachable: dbHealthy,
      databaseError: dbError,
      externalNotificationProviders: getExternalNotificationProviderStatuses(),
    },
    { status: configured && dbHealthy ? 200 : 503 }
  );
}
