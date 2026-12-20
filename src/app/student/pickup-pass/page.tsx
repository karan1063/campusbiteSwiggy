import {
  StudentPickupPassClient,
  type PickupHubInfo,
  type StudentPickupPassItem,
} from "@/features/pickup/components/StudentPickupPassClient";
import { requireRole } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export const instant = false;

export default async function StudentPickupPassPage() {
  const session = await requireRole("student");
  const supabase = createSupabasePublicServerClient();

  const { data, error } = await supabase.rpc(
    "get_or_issue_student_pickup_passes",
    { p_student_id: session.userId }
  );

  const payload = (data as {
    hub?: PickupHubInfo;
    passes?: StudentPickupPassItem[];
  } | null) ?? { passes: [] };

  return (
    <StudentPickupPassClient
      studentId={session.userId}
      fullName={session.fullName}
      email={session.email}
      initialHub={payload.hub ?? null}
      initialPasses={payload.passes ?? []}
      initialError={error?.message ?? null}
    />
  );
}
