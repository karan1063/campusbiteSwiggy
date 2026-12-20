import {
  DeliveryDashboardClient,
  type DeliveryOrderItem,
} from "@/features/delivery/components/DeliveryDashboardClient";
import { requireRole } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export const instant = false;

export default async function DeliveryDashboardPage() {
  const session = await requireRole("delivery");
  const supabase = createSupabasePublicServerClient();

  const { data, error } = await supabase.rpc("delivery_partner_list_orders", {
    p_partner_id: session.userId,
  });

  const payload = (data as {
    suspended?: boolean;
    orders?: DeliveryOrderItem[];
  } | null) ?? { suspended: false, orders: [] };

  return (
    <DeliveryDashboardClient
      partnerName={session.fullName}
      partnerEmail={session.email}
      suspended={Boolean(payload.suspended)}
      initialOrders={payload.orders ?? []}
      initialError={error?.message ?? null}
    />
  );
}
