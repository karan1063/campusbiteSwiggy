import { NextResponse } from "next/server";
import {
  authenticateDemoAccount,
  ROLE_HOME_PATH,
} from "@/features/auth/demo-accounts";
import {
  createSignedSessionToken,
  DEMO_SESSION_COOKIE,
} from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";
import { logEvent } from "@/lib/logging/logger";
import { checkRateLimit, getClientKey } from "@/lib/security/rate-limit";
import type { UserRole } from "@/types";
import type { LoginRequestBody } from "@/types/auth";

const VALID_ROLES: readonly UserRole[] = [
  "student",
  "restaurant",
  "admin",
  "delivery",
];

export async function POST(request: Request) {
  const rl = checkRateLimit(getClientKey(request, "auth_login"), 30, 60_000);
  if (!rl.allowed) {
    logEvent("warn", "rate_limit_exceeded", { endpoint: "/api/auth/login" });
    return NextResponse.json(
      { error: "Too many login attempts. Please wait a minute." },
      { status: 429 }
    );
  }
  try {
    const body = (await request.json()) as Partial<LoginRequestBody>;
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const role = body.role;

    if (!email || !password || !role || !VALID_ROLES.includes(role)) {
      return NextResponse.json(
        { error: "Email, password, and a valid role are required." },
        { status: 400 }
      );
    }

    let account = authenticateDemoAccount(email, password, role);

    if (!account && (role === "student" || role === "restaurant")) {
      const supabase = createSupabasePublicServerClient();
      const { data } = await supabase.rpc("authenticate_registered_account", {
        p_email: email,
        p_password: password,
        p_role: role,
      });
      if (data) {
        const reg = data as {
          user_id: string;
          full_name: string;
          email: string;
          role: UserRole;
        };
        account = {
          userId: reg.user_id,
          fullName: reg.full_name,
          email: reg.email,
          password: "",
          role: reg.role,
          label: reg.full_name,
          description: "Registered account",
        };
      }
    }

    if (!account) {
      return NextResponse.json(
        {
          error:
            "Invalid demo credentials or selected role does not match this account.",
        },
        { status: 401 }
      );
    }

    const { token, session } = await createSignedSessionToken({
      userId: account.userId,
      fullName: account.fullName,
      email: account.email,
      role: account.role,
    });

    const redirectTo = ROLE_HOME_PATH[account.role];
    const response = NextResponse.json({ user: session, redirectTo });

    response.cookies.set({
      name: DEMO_SESSION_COOKIE,
      value: token,
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 8,
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: "Unable to process login request." },
      { status: 400 }
    );
  }
}
