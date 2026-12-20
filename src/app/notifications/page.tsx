import { redirect } from "next/navigation";
import { NotificationCentreClient } from "@/features/notifications/components/NotificationCentreClient";
import { getServerSession } from "@/lib/auth/session";

export const instant = false;

export default async function NotificationsPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }
  return <NotificationCentreClient role={session.role} />;
}
