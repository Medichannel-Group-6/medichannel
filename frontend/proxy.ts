import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE, verifySessionToken } from "@/lib/session-token";
import { ROLE_HOME, type Role } from "@/lib/types/auth";

/** Each role area and the only role allowed into it. */
const AREAS: { prefix: string; role: Role }[] = [
  { prefix: "/patient", role: "CUSTOMER" },
  { prefix: "/doctor", role: "DOCTOR" },
  { prefix: "/manager", role: "MANAGER" },
  { prefix: "/admin", role: "ADMIN" },
];

const CHANGE_PASSWORD = "/change-password";
const GUEST_ONLY = ["/login", "/register"];

function inside(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function redirectTo(request: NextRequest, path: string): NextResponse {
  return NextResponse.redirect(new URL(path, request.url));
}

/**
 * First line of route protection, before any page renders:
 * - no or invalid cookie in a role area or on /change-password -> /login?next=...
 * - a user who must change their password -> /change-password
 * - the wrong role for an area -> home page
 * - a signed-in user on /login or /register -> their own home page
 * Spring still checks role and ownership on every API call; this only keeps people off
 * pages they cannot use.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const area = AREAS.find((item) => inside(pathname, item.prefix));
  const isChangePassword = inside(pathname, CHANGE_PASSWORD);
  const isGuestOnly = GUEST_ONLY.some((path) => inside(pathname, path));

  const user = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);

  if (!user) {
    if (area || isChangePassword) {
      const login = new URL("/login", request.url);
      login.searchParams.set("next", pathname + search);
      const response = NextResponse.redirect(login);
      // Drop an expired or tampered cookie so the browser stops sending it.
      if (request.cookies.has(SESSION_COOKIE)) response.cookies.delete(SESSION_COOKIE);
      return response;
    }
    return NextResponse.next();
  }

  if (user.mustChangePassword) {
    return isChangePassword || !(area || isGuestOnly)
      ? NextResponse.next()
      : redirectTo(request, CHANGE_PASSWORD);
  }

  if (isGuestOnly) return redirectTo(request, ROLE_HOME[user.role]);
  if (area && area.role !== user.role) return redirectTo(request, "/");
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/patient/:path*",
    "/doctor/:path*",
    "/manager/:path*",
    "/admin/:path*",
    "/change-password",
    "/login",
    "/register",
  ],
};
