// Server-only module. Verifies the session cookie locally with jose (no call to Spring).
import { jwtVerify } from "jose";
import { redirect } from "next/navigation";

import { readSessionToken } from "@/lib/server-api";
import { ROLE_HOME, type Role } from "@/lib/types/auth";

export type SessionUser = {
  id: number;
  role: Role;
  mustChangePassword: boolean;
};

const ROLES: readonly Role[] = ["CUSTOMER", "DOCTOR", "MANAGER", "ADMIN"];

function secretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not set");
  // Same key as Spring: the UTF-8 bytes of JWT_SECRET, HS256.
  return new TextEncoder().encode(secret);
}

/** Checks signature and expiry. Returns null for any invalid, expired or WebSocket token. */
export async function verifySessionToken(token: string | undefined): Promise<SessionUser | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    const role = payload.role as Role;
    if (payload.typ === "ws" || !payload.sub || !ROLES.includes(role)) return null;
    return { id: Number(payload.sub), role, mustChangePassword: payload.mcp === true };
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  return verifySessionToken(await readSessionToken());
}

/**
 * For server components and layouts: the logged-in user with one of the given roles.
 * Otherwise redirects (login, change password, or the user's own home page).
 */
export async function requireRole(role: Role | Role[], nextPath?: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect(nextPath ? `/login?next=${encodeURIComponent(nextPath)}` : "/login");
  }
  if (user.mustChangePassword) redirect("/change-password");
  const allowed = Array.isArray(role) ? role : [role];
  if (!allowed.includes(user.role)) redirect(ROLE_HOME[user.role] ?? "/");
  return user;
}
