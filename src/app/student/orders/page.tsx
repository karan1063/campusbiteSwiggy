import { OrdersHistoryClient } from "@/features/student/components/OrdersHistoryClient";
import { fetchStudentOrdersServer } from "@/features/student/server-api";
import { requireRole } from "@/lib/auth/session";

export const instant = false;

export default async function StudentOrdersPage() {
  const session = await requireRole("student");
  const initialData = await fetchStudentOrdersServer(session.userId);

  return (
    <OrdersHistoryClient
      initialOrders={initialData.orders}
      initialError={initialData.error}
    />
  );
}
