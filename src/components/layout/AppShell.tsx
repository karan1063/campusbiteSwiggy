import { Suspense, type ReactNode } from "react";
import { getServerSession } from "@/lib/auth/session";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";

interface AppShellProps {
  children: ReactNode;
}

async function NavbarWithSession() {
  const session = await getServerSession();
  return <Navbar session={session} />;
}

export function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex min-h-screen flex-col bg-cb-warm-white text-cb-navy">
      <Suspense
        fallback={
          <header className="h-16 border-b border-cb-grey bg-cb-white/95" />
        }
      >
        <NavbarWithSession />
      </Suspense>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <Suspense fallback={null}>{children}</Suspense>
      </main>
      <Footer />
    </div>
  );
}
