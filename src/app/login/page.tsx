import { redirect } from "next/navigation";
import { LoginForm } from "@/features/auth/components/LoginForm";
import { ROLE_HOME_PATH } from "@/features/auth/demo-accounts";
import { getServerSession } from "@/lib/auth/session";

export const instant = false;

export default async function LoginPage() {
  const session = await getServerSession();
  if (session) {
    redirect(ROLE_HOME_PATH[session.role]);
  }

  return (
    <div className="mx-auto grid max-w-5xl items-stretch gap-6 py-4 sm:py-8 lg:grid-cols-[1.05fr_1.15fr]">
      {/* Brand Showcase Panel */}
      <section className="flex flex-col justify-between rounded-3xl bg-cb-navy p-7 text-cb-white shadow-lg sm:p-9">
        <div>
          <div className="inline-flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-cb-orange text-base font-extrabold text-cb-white shadow-sm">
              CB
            </span>
            <div>
              <p className="text-lg font-bold tracking-tight">CampusBite</p>
              <p className="text-[11px] font-medium text-cb-white/65">
                Swiggy-First Campus Hub Prototype
              </p>
            </div>
          </div>

          <h1 className="mt-8 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            Your Food, Ready{" "}
            <span className="text-cb-orange">Before Your Break.</span>
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-cb-white/75">
            Skip the lunch rush. Pre-order from 25+ campus kitchens, join hostel
            group orders, subscribe to Monthly Dabba plans, or manage your
            partner kitchen.
          </p>
        </div>

        <div className="mt-8 space-y-3 border-t border-cb-white/10 pt-6 text-xs text-cb-white/85">
          <div className="flex items-center gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cb-orange/20 font-bold text-cb-orange">
              1
            </span>
            <span>Advance slot ordering &amp; QR-verified campus pickup</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cb-teal/20 font-bold text-cb-teal">
              2
            </span>
            <span>Student &amp; Restaurant Partner self-registration</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-cb-white/10 font-bold text-cb-white">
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
  );
}
