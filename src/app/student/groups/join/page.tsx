import {
  JoinGroupClient,
  type GroupPreview,
} from "@/features/groups/components/JoinGroupClient";
import { requireRole } from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export const instant = false;

export default async function JoinGroupPage({
  searchParams,
}: {
  searchParams: Promise<{ code?: string }>;
}) {
  const session = await requireRole("student");
  const params = await searchParams;
  const initialCode = typeof params.code === "string" ? params.code.trim() : "";

  let initialPreview: GroupPreview | null = null;
  let initialError: string | null = null;

  if (initialCode) {
    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("preview_group_order", {
      p_code_or_id: initialCode,
    });
    if (error) {
      initialError = error.message;
    } else if (data) {
      initialPreview = data as GroupPreview;
    } else {
      initialError = "Group not found for that invite code.";
    }
  }

  return (
    <JoinGroupClient
      studentId={session.userId}
      fullName={session.fullName}
      email={session.email}
      initialCode={initialCode}
      initialPreview={initialPreview}
      initialError={initialError}
    />
  );
}
