import { CheckoutClient } from "@/features/student/components/CheckoutClient";
import { requireRole } from "@/lib/auth/session";

export const instant = false;

export default async function StudentCheckoutPage() {
  const session = await requireRole("student");
  return (
    <CheckoutClient
      studentName={session.fullName}
      studentEmail={session.email}
    />
  );
}
