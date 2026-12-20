import { NextResponse } from "next/server";
import { ROLE_HOME_PATH } from "@/features/auth/demo-accounts";
import {
  createSignedSessionToken,
  DEMO_SESSION_COOKIE,
} from "@/lib/auth/session";
import { createSupabasePublicServerClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      fullName?: string;
      email?: string;
      password?: string;
      role?: string;
      restaurantName?: string;
      cuisine?: string;
      address?: string;
    };

    const fullName =
      typeof body.fullName === "string" ? body.fullName.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const role = typeof body.role === "string" ? body.role.trim() : "";
    const restaurantName =
      typeof body.restaurantName === "string"
        ? body.restaurantName.trim()
        : null;
    const cuisine =
      typeof body.cuisine === "string" ? body.cuisine.trim() : null;
    const address =
      typeof body.address === "string" ? body.address.trim() : null;

    if (role !== "student" && role !== "restaurant") {
      return NextResponse.json(
        {
          error:
            "Self-registration is only available for Student or Restaurant accounts.",
        },
        { status: 403 }
      );
    }

    const supabase = createSupabasePublicServerClient();
    const { data, error } = await supabase.rpc("register_demo_account", {
      p_full_name: fullName,
      p_email: email,
      p_password: password,
      p_role: role,
      p_restaurant_name: restaurantName,
      p_cuisine: cuisine,
      p_address: address,
    });

    if (error || !data) {
      const status =
        error?.code === "42501"
          ? 403
          : error?.code === "23505"
          ? 409
          : 400;
      return NextResponse.json(
        { error: error?.message ?? "Registration failed." },
        { status }
      );
    }

    const created = data as {
      user_id: string;
      full_name: string;
      email: string;
      role: "student" | "restaurant";
    };

    const { token, session } = await createSignedSessionToken({
      userId: created.user_id,
      fullName: created.full_name,
      email: created.email,
      role: created.role,
    });

    const redirectTo = ROLE_HOME_PATH[created.role];
    const response = NextResponse.json(
      { user: session, redirectTo },
      { status: 201 }
    );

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
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Unable to complete registration.",
      },
      { status: 400 }
    );
  }
}
