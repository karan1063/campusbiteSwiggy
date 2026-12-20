import Link from "next/link";
import { LoginForm } from "@/features/auth/components/LoginForm";
import { ROLE_HOME_PATH } from "@/features/auth/demo-accounts";
import { getServerSession } from "@/lib/auth/session";

export const instant = false;

export default async function LoginPage() {
  const session = await getServerSession();

  return (
    <div className="mx-auto max-w-5xl space-y-5 py-2 sm:py-6">
      {session ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cb-grey bg-cb-white px-4 py-3 text-xs shadow-xs">
          <span className="text-cb-muted">
            Currently signed in as{" "}
            <strong className="text-cb-navy">{session.fullName}</strong> (
            <span className="capitalize">{session.role}</span>)
          </span>
          <Link
            href={ROLE_HOME_PATH[session.role]}
            className="rounded-xl bg-cb-orange px-3.5 py-1.5 font-semibold text-cb-white transition-colors hover:bg-cb-orange-hover"
          >
            Continue to {session.role} dashboard &rarr;
          </Link>
        </div>
      ) : null}

      <div className="grid items-stretch gap-6 rounded-2xl border border-cb-grey bg-cb-warm-white p-4 shadow-xs sm:p-8 lg:grid-cols-[1.05fr_1.15fr]">
        {/* Brand Showcase Panel */}
        <section className="flex flex-col justify-between rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-xs sm:p-8">
          <div>
            <div className="inline-flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-cb-orange text-base font-extrabold text-cb-white shadow-xs">
                CB
              </span>
              <div>
                <p className="text-lg font-bold tracking-tight text-cb-navy">
                  CampusBite
                </p>
                <p className="text-[11px] font-medium text-cb-muted">
                  Swiggy-First Campus Food Platform
                </p>
              </div>
            </div>

            <h1 className="mt-7 text-3xl font-extrabold leading-tight tracking-tight text-cb-navy sm:text-4xl">
              Your Food, Ready{" "}
              <span className="text-cb-orange">Before Your Break.</span>
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-cb-muted">
              Skip the lunch rush. Pre-order from 25+ campus kitchens, join
              hostel group orders, subscribe to Monthly Dabba plans, or manage
              your partner kitchen.
            </p>
          </div>

          <div className="mt-8 space-y-3 border-t border-cb-grey pt-6 text-xs text-cb-navy">
            <div className="flex items-center gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cb-warm-white font-bold text-cb-orange">
                1
              </span>
              <span>Advance slot ordering &amp; QR-verified campus pickup</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cb-teal/10 font-bold text-cb-teal">
                2
              </span>
              <span>Student &amp; Restaurant Partner self-registration</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cb-bg font-bold text-cb-navy">
                3
              </span>
              <span>Role-protected dashboards &amp; OTP-verified delivery</span>
            </div>
          </div>
        </section>

        {/* Interactive Sign In / Register Card */}
        <div className="flex items-center justify-center">
          <LoginForm />
        </div>
      </div>
    </div>
  );
}
