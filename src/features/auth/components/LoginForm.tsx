"use client";

import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  DEMO_ACCOUNTS,
  type DemoAccountRecord,
} from "@/features/auth/demo-accounts";
import type { UserRole } from "@/types";
import type { LoginResponseBody } from "@/types/auth";

export function LoginForm() {
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get("redirect");

  const [mode, setMode] = useState<"login" | "register">("login");

  // Sign-In state
  const [role, setRole] = useState<UserRole>("student");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // Registration state (Student or Restaurant ONLY — never Admin)
  const [regRole, setRegRole] = useState<"student" | "restaurant">("student");
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [restaurantName, setRestaurantName] = useState("");
  const [cuisine, setCuisine] = useState("");
  const [address, setAddress] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const primaryQuickFills = [
    DEMO_ACCOUNTS.find((a) => a.role === "student")!,
    DEMO_ACCOUNTS.find((a) => a.email === "restaurant@campusbite.demo")!,
    DEMO_ACCOUNTS.find((a) => a.role === "delivery")!,
    DEMO_ACCOUNTS.find((a) => a.role === "admin")!,
  ];
  const restaurantAccounts = DEMO_ACCOUNTS.filter(
    (a) => a.role === "restaurant"
  );
  const studentAccounts = DEMO_ACCOUNTS.filter((a) => a.role === "student");

  function handleQuickFillAccount(account: DemoAccountRecord) {
    setRole(account.role);
    setEmail(account.email);
    setPassword(account.password);
    setError(null);
  }

  async function handleLoginSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError("Please enter both email and password.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          password,
          role,
        }),
      });

      const data = (await response.json()) as Partial<LoginResponseBody> & {
        error?: string;
      };

      if (!response.ok || !data.redirectTo) {
        setError(data.error ?? "Login failed. Please check your credentials.");
        setIsSubmitting(false);
        return;
      }

      const target =
        redirectParam && redirectParam.startsWith(data.redirectTo)
          ? redirectParam
          : data.redirectTo;

      setIsSubmitting(false);
      window.location.assign(target);
    } catch {
      setError("Network error while signing in. Please try again.");
      setIsSubmitting(false);
    }
  }

  async function handleRegisterSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    if (!regName.trim() || !regEmail.trim() || regPassword.length < 6) {
      setError("Name, valid email, and password (min 6 chars) are required.");
      return;
    }
    if (regRole === "restaurant" && !restaurantName.trim()) {
      setError("Restaurant name is required when registering as a Restaurant.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: regName.trim(),
          email: regEmail.trim(),
          password: regPassword,
          role: regRole,
          restaurantName:
            regRole === "restaurant" ? restaurantName.trim() : undefined,
          cuisine: regRole === "restaurant" ? cuisine.trim() : undefined,
          address: regRole === "restaurant" ? address.trim() : undefined,
        }),
      });

      const data = (await response.json()) as Partial<LoginResponseBody> & {
        error?: string;
      };

      if (!response.ok || !data.redirectTo) {
        setError(data.error ?? "Could not complete registration.");
        setIsSubmitting(false);
        return;
      }

      setIsSubmitting(false);
      window.location.assign(data.redirectTo);
    } catch {
      setError("Network error during registration. Please try again.");
      setIsSubmitting(false);
    }
  }

  return (
    <div className="w-full rounded-3xl border border-cb-grey bg-cb-white p-6 shadow-md sm:p-8">
      {/* Mode Switcher: Sign In vs Register */}
      <div className="grid grid-cols-2 rounded-2xl bg-cb-warm-white p-1">
        <button
          type="button"
          onClick={() => {
            setMode("login");
            setError(null);
          }}
          className={`rounded-xl py-2.5 text-sm font-bold transition-all ${
            mode === "login"
              ? "bg-cb-white text-cb-navy shadow-xs"
              : "text-cb-navy/60 hover:text-cb-navy"
          }`}
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("register");
            setError(null);
          }}
          className={`rounded-xl py-2.5 text-sm font-bold transition-all ${
            mode === "register"
              ? "bg-cb-white text-cb-orange shadow-xs"
              : "text-cb-navy/60 hover:text-cb-navy"
          }`}
        >
          Create Account
        </button>
      </div>

      {error ? (
        <div
          role="alert"
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
        >
          {error}
        </div>
      ) : null}

      {mode === "login" ? (
        <>
          <div className="mt-5 rounded-2xl border border-cb-orange/25 bg-cb-warm-white p-3.5">
            <p className="text-[11px] font-bold uppercase tracking-wide text-cb-orange">
              Quick-Fill Demo Credentials
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {primaryQuickFills.map((account) => {
                const selected =
                  role === account.role &&
                  (account.role !== "restaurant" ||
                    restaurantAccounts.some((r) => r.email === email));
                const shortLabel =
                  account.role === "student"
                    ? "Student"
                    : account.role === "admin"
                    ? "Admin"
                    : account.role === "delivery"
                    ? "Delivery"
                    : "Restaurant";
                return (
                  <button
                    key={account.email}
                    type="button"
                    onClick={() => handleQuickFillAccount(account)}
                    className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors ${
                      selected
                        ? "border-cb-orange bg-cb-orange text-cb-white"
                        : "border-cb-grey bg-cb-white text-cb-navy hover:border-cb-orange"
                    }`}
                  >
                    {shortLabel}
                  </button>
                );
              })}
            </div>

            {role === "student" ? (
              <div className="mt-3 border-t border-cb-grey/70 pt-2.5">
                <p className="text-[11px] font-semibold text-cb-navy/75">
                  Switch Demo Student:
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {studentAccounts.map((acc) => {
                    const isSelected = email === acc.email;
                    return (
                      <button
                        key={acc.email}
                        type="button"
                        onClick={() => handleQuickFillAccount(acc)}
                        className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                          isSelected
                            ? "border-cb-navy bg-cb-navy text-cb-white"
                            : "border-cb-grey bg-cb-white text-cb-navy/80 hover:border-cb-orange"
                        }`}
                      >
                        {acc.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {role === "restaurant" ? (
              <div className="mt-3 border-t border-cb-grey/70 pt-2.5">
                <p className="text-[11px] font-semibold text-cb-navy/75">
                  Switch Demo Restaurant Owner:
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {restaurantAccounts.map((acc) => {
                    const isSelected = email === acc.email;
                    return (
                      <button
                        key={acc.email}
                        type="button"
                        onClick={() => handleQuickFillAccount(acc)}
                        className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                          isSelected
                            ? "border-cb-navy bg-cb-navy text-cb-white"
                            : "border-cb-grey bg-cb-white text-cb-navy/80 hover:border-cb-orange"
                        }`}
                      >
                        {acc.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>

          <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
            <div>
              <span className="block text-xs font-semibold uppercase tracking-wide text-cb-navy/75">
                Select Role
              </span>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(["student", "restaurant", "delivery", "admin"] as const).map(
                  (option) => {
                    const active = role === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => {
                          setRole(option);
                          setError(null);
                        }}
                        aria-pressed={active}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold capitalize transition-colors ${
                          active
                            ? "border-cb-navy bg-cb-navy text-cb-white"
                            : "border-cb-grey bg-cb-white text-cb-navy/80 hover:bg-cb-warm-white"
                        }`}
                      >
                        {option}
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-cb-navy"
              >
                Email
              </label>
              <input
                id="login-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@campusbite.demo"
                className="mt-1 w-full rounded-xl border border-cb-grey bg-cb-white px-3.5 py-2.5 text-sm text-cb-navy outline-none transition-colors focus:border-cb-orange"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-cb-navy"
              >
                Password
              </label>
              <input
                id="login-password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="mt-1 w-full rounded-xl border border-cb-grey bg-cb-white px-3.5 py-2.5 text-sm text-cb-navy outline-none transition-colors focus:border-cb-orange"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-xl bg-cb-orange px-4 py-3 text-sm font-bold text-cb-white shadow-sm transition-colors hover:bg-cb-orange/90 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Signing in..." : `Sign in as ${role}`}
            </button>
          </form>
        </>
      ) : (
        <form onSubmit={handleRegisterSubmit} className="mt-5 space-y-4">
          <div>
            <span className="block text-xs font-semibold uppercase tracking-wide text-cb-navy/75">
              Register As
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setRegRole("student");
                  setError(null);
                }}
                className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors ${
                  regRole === "student"
                    ? "border-cb-orange bg-cb-orange text-cb-white"
                    : "border-cb-grey bg-cb-white text-cb-navy hover:border-cb-orange"
                }`}
              >
                Register as Student
              </button>
              <button
                type="button"
                onClick={() => {
                  setRegRole("restaurant");
                  setError(null);
                }}
                className={`rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors ${
                  regRole === "restaurant"
                    ? "border-cb-navy bg-cb-navy text-cb-white"
                    : "border-cb-grey bg-cb-white text-cb-navy hover:border-cb-orange"
                }`}
              >
                Register as Restaurant
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-cb-navy">
              {regRole === "restaurant" ? "Owner Full Name" : "Student Full Name"}
            </label>
            <input
              type="text"
              required
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              placeholder={
                regRole === "restaurant" ? "e.g. Rajesh Kulkarni" : "e.g. Priya Verma"
              }
              className="mt-1 w-full rounded-xl border border-cb-grey px-3.5 py-2.5 text-sm text-cb-navy outline-none focus:border-cb-orange"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-cb-navy">
                Email
              </label>
              <input
                type="email"
                required
                value={regEmail}
                onChange={(e) => setRegEmail(e.target.value)}
                placeholder="you@campus.edu"
                className="mt-1 w-full rounded-xl border border-cb-grey px-3.5 py-2.5 text-sm text-cb-navy outline-none focus:border-cb-orange"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-cb-navy">
                Password (min 6 chars)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={regPassword}
                onChange={(e) => setRegPassword(e.target.value)}
                placeholder="Create password"
                className="mt-1 w-full rounded-xl border border-cb-grey px-3.5 py-2.5 text-sm text-cb-navy outline-none focus:border-cb-orange"
              />
            </div>
          </div>

          {regRole === "restaurant" ? (
            <div className="space-y-3 rounded-2xl border border-cb-grey bg-cb-warm-white p-3.5">
              <p className="text-[11px] font-bold text-cb-navy">
                Restaurant Partner Details
              </p>
              <div>
                <label className="block text-xs font-semibold text-cb-navy">
                  Restaurant Name
                </label>
                <input
                  type="text"
                  required
                  value={restaurantName}
                  onChange={(e) => setRestaurantName(e.target.value)}
                  placeholder="e.g. Campus Tandoor Kitchen"
                  className="mt-1 w-full rounded-xl border border-cb-grey bg-cb-white px-3 py-2 text-sm text-cb-navy outline-none focus:border-cb-orange"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-cb-navy">
                    Cuisine
                  </label>
                  <input
                    type="text"
                    value={cuisine}
                    onChange={(e) => setCuisine(e.target.value)}
                    placeholder="e.g. North Indian"
                    className="mt-1 w-full rounded-xl border border-cb-grey bg-cb-white px-3 py-2 text-sm text-cb-navy outline-none focus:border-cb-orange"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-cb-navy">
                    Campus Location
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="e.g. Hostel Block C"
                    className="mt-1 w-full rounded-xl border border-cb-grey bg-cb-white px-3 py-2 text-sm text-cb-navy outline-none focus:border-cb-orange"
                  />
                </div>
              </div>
              <p className="text-[11px] text-cb-navy/70">
                New restaurant kitchens start as <strong>Pending Approval</strong>{" "}
                until approved by Admin.
              </p>
            </div>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-xl bg-cb-orange px-4 py-3 text-sm font-bold text-cb-white shadow-sm transition-colors hover:bg-cb-orange/90 disabled:opacity-60"
          >
            {isSubmitting
              ? "Creating Account..."
              : regRole === "student"
              ? "Register as Student"
              : "Register as Restaurant"}
          </button>
        </form>
      )}
    </div>
  );
}
