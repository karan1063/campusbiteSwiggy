import Link from "next/link";
import { DEMO_ACCOUNTS, ROLE_HOME_PATH } from "@/features/auth/demo-accounts";
import { getServerSession } from "@/lib/auth/session";
import { isSupabaseConfigured } from "@/lib/supabase/client";

const DESIGN_TOKENS = [
  { name: "Orange", hex: "#FF7417", swatchClass: "bg-cb-orange" },
  { name: "White", hex: "#FFFFFF", swatchClass: "bg-cb-white border border-cb-grey" },
  { name: "Warm White", hex: "#FFF8F1", swatchClass: "bg-cb-warm-white border border-cb-grey" },
  { name: "Navy", hex: "#171B2E", swatchClass: "bg-cb-navy" },
  { name: "Teal", hex: "#35A58B", swatchClass: "bg-cb-teal" },
  { name: "Grey", hex: "#E8EAF0", swatchClass: "bg-cb-grey" },
];

export const instant = false;

export default async function HomePage() {
  const supabaseEnvPresent = isSupabaseConfigured();
  const session = await getServerSession();

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-cb-grey bg-cb-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-cb-orange/15 px-3 py-1 text-xs font-semibold text-cb-orange">
            Phase 3 &middot; Demo Auth &amp; Role Access
          </span>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              supabaseEnvPresent
                ? "bg-cb-teal/15 text-cb-teal"
                : "bg-cb-grey text-cb-navy/80"
            }`}
          >
            {supabaseEnvPresent
              ? "Supabase Env Configured"
              : "Supabase Env Not Set"}
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-bold tracking-tight text-cb-navy sm:text-3xl">
          CampusBite Prototype
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-cb-navy/75 sm:text-base">
          Swiggy-first campus food ordering and consolidated pickup hub
          platform. Sign in with a demo role to access your protected Student,
          Restaurant, or Admin dashboard shell.
        </p>

        <div className="mt-5 flex flex-wrap gap-3">
          {session ? (
            <Link
              href={ROLE_HOME_PATH[session.role]}
              className="rounded-xl bg-cb-orange px-4 py-2.5 text-sm font-semibold text-cb-white shadow-sm transition-colors hover:bg-cb-orange/90"
            >
              Go to {session.role} dashboard &rarr;
            </Link>
          ) : (
            <Link
              href="/login"
              className="rounded-xl bg-cb-orange px-4 py-2.5 text-sm font-semibold text-cb-white shadow-sm transition-colors hover:bg-cb-orange/90"
            >
              Open Demo Login &rarr;
            </Link>
          )}
        </div>
      </section>

      <section aria-labelledby="workspaces-heading" className="space-y-4">
        <h2
          id="workspaces-heading"
          className="text-lg font-semibold text-cb-navy"
        >
          Role-Protected Workspaces
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {DEMO_ACCOUNTS.map((account) => {
            const href =
              session?.role === account.role
                ? ROLE_HOME_PATH[account.role]
                : "/login";
            return (
              <Link
                key={account.email}
                href={href}
                className="group flex flex-col justify-between rounded-2xl border border-cb-grey bg-cb-white p-5 transition-colors hover:border-cb-orange"
              >
                <div>
                  <span className="inline-block rounded-md bg-cb-warm-white px-2.5 py-1 text-xs font-medium text-cb-navy/80">
                    Role: {account.label}
                  </span>
                  <h3 className="mt-3 text-base font-semibold text-cb-navy group-hover:text-cb-orange">
                    {account.label} Dashboard
                  </h3>
                  <p className="mt-1.5 text-sm text-cb-navy/70">
                    {account.description}
                  </p>
                </div>
                <span className="mt-4 text-xs font-semibold text-cb-teal">
                  {session?.role === account.role
                    ? "Open dashboard →"
                    : "Sign in to access →"}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <section
        aria-labelledby="tokens-heading"
        className="rounded-2xl border border-cb-grey bg-cb-white p-6"
      >
        <h2 id="tokens-heading" className="text-base font-semibold text-cb-navy">
          CampusBite Design System
        </h2>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {DESIGN_TOKENS.map((token) => (
            <div
              key={token.name}
              className="flex items-center gap-3 rounded-xl border border-cb-grey bg-cb-warm-white/60 p-2.5"
            >
              <span
                className={`h-8 w-8 shrink-0 rounded-lg ${token.swatchClass}`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-cb-navy">
                  {token.name}
                </p>
                <p className="font-mono text-[11px] text-cb-navy/65">
                  {token.hex}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
