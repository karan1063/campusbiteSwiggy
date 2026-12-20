import { StudentDashboardClient } from "@/features/student/components/StudentDashboardClient";
import { fetchStudentDashboardDataServer } from "@/features/student/server-api";
import { requireRole } from "@/lib/auth/session";

export const instant = false;

interface DashboardPageProps {
  searchParams: Promise<{ access?: string }>;
}

export default async function StudentDashboardPage({
  searchParams,
}: DashboardPageProps) {
  const [session, params] = await Promise.all([
    requireRole("student"),
    searchParams,
  ]);
  const initialData = await fetchStudentDashboardDataServer(session.userId);

  return (
    <StudentDashboardClient
      fullName={session.fullName}
      accessDenied={params.access === "denied"}
      initialRestaurants={initialData.restaurants}
      initialMeals={initialData.meals}
      initialSlots={initialData.slots}
      initialOrders={initialData.orders}
      initialNotifications={initialData.notifications}
      initialError={initialData.error}
    />
  );
}
