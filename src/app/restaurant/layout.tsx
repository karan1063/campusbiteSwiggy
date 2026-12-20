import { Suspense, type ReactNode } from "react";
import { RestaurantShell } from "@/features/restaurant/components/RestaurantShell";
import { requireRole } from "@/lib/auth/session";

async function RestaurantProtectedShell({ children }: { children: ReactNode }) {
  const session = await requireRole("restaurant");

  return (
    <RestaurantShell ownerName={session.fullName} ownerEmail={session.email}>
      {children}
    </RestaurantShell>
  );
}

export default function RestaurantLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense fallback={null}>
      <RestaurantProtectedShell>{children}</RestaurantProtectedShell>
    </Suspense>
  );
}
