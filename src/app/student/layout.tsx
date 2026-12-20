import { Suspense, type ReactNode } from "react";
import { CartDrawer } from "@/features/student/components/CartDrawer";
import { StudentBottomNav } from "@/features/student/components/StudentBottomNav";
import { StudentHeader } from "@/features/student/components/StudentHeader";
import { CartProvider } from "@/features/student/context/CartContext";
import { requireRole } from "@/lib/auth/session";

async function StudentProtectedShell({ children }: { children: ReactNode }) {
  const session = await requireRole("student");

  return (
    <CartProvider>
      <div className="pb-20 md:pb-0">
        <StudentHeader
          studentId={session.userId}
          fullName={session.fullName}
          email={session.email}
        />
        {children}
      </div>
      <CartDrawer />
      <StudentBottomNav />
    </CartProvider>
  );
}

export default function StudentLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense fallback={null}>
      <StudentProtectedShell>{children}</StudentProtectedShell>
    </Suspense>
  );
}
