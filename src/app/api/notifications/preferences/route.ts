import { NextResponse } from "next/server";
import { getServerSession } from "@/lib/auth/session";
import { getExternalNotificationProviderStatuses } from "@/lib/notifications/providers";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET() {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!UUID_REGEX.test(session.userId)) {
    return NextResponse.json({
      preferences: {
        user_id: session.userId,
        order_updates: true,
        pickup_delivery: true,
        subscriptions: true,
        offers_loyalty: true,
        announcements: true,
        channel_in_app: true,
        channel_email: false,
        channel_sms: false,
        channel_whatsapp: false,
      },
      externalProviders: getExternalNotificationProviderStatuses(),
    });
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("get_notification_preferences", {
      p_user_id: session.userId,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      preferences: data,
      externalProviders: getExternalNotificationProviderStatuses(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load notification preferences.",
      },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  const session = await getServerSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  try {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc(
      "upsert_notification_preferences",
      {
        p_user_id: session.userId,
        p_order_updates: Boolean(body.order_updates ?? true),
        p_pickup_delivery: Boolean(body.pickup_delivery ?? true),
        p_subscriptions: Boolean(body.subscriptions ?? true),
        p_offers_loyalty: Boolean(body.offers_loyalty ?? true),
        p_announcements: Boolean(body.announcements ?? true),
        p_channel_in_app: Boolean(body.channel_in_app ?? true),
        p_channel_email: Boolean(body.channel_email ?? false),
        p_channel_sms: Boolean(body.channel_sms ?? false),
        p_channel_whatsapp: Boolean(body.channel_whatsapp ?? false),
      }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      preferences: data,
      externalProviders: getExternalNotificationProviderStatuses(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to save notification preferences.",
      },
      { status: 500 }
    );
  }
}
