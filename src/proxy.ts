import { NextResponse, type NextRequest } from "next/server";
import { ROLE_HOME_PATH } from "@/features/auth/demo-accounts";
import {
  DEMO_SESSION_COOKIE,
  verifySignedSessionToken,
} from "@/lib/auth/session";
import type { UserRole } from "@/types";

const ROUTE_ROLE_MAP: ReadonlyArray<{ prefix: string; role: UserRole }> = [
  { prefix: "/student", role: "student" },
  { prefix: "/restaurant", role: "restaurant" },
  { prefix: "/admin", role: "admin" },
  { prefix: "/delivery", role: "delivery" },
];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname === "/") {
    const rawCookie = request.cookies.get(DEMO_SESSION_COOKIE)?.value;
    const session = await verifySignedSessionToken(rawCookie);
    const dest = session ? ROLE_HOME_PATH[session.role] : "/login";
    return NextResponse.redirect(new URL(dest, request.url));
  }

  const matched = ROUTE_ROLE_MAP.find(
    (entry) => pathname === entry.prefix || pathname.startsWith(`${entry.prefix}/`)
  );

  if (!matched) {
    return NextResponse.next();
  }

  const rawCookie = request.cookies.get(DEMO_SESSION_COOKIE)?.value;
  const session = await verifySignedSessionToken(rawCookie);

  if (!session) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (session.role !== matched.role) {
    const homeUrl = new URL(ROLE_HOME_PATH[session.role], request.url);
    homeUrl.searchParams.set("access", "denied");
    return NextResponse.redirect(homeUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/student/:path*", "/restaurant/:path*", "/admin/:path*", "/delivery/:path*"],
};
