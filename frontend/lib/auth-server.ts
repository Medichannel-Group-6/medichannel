// Server-only module. Verifies the session cookie locally with jose (no call to Spring).
import { redirect } from "next/navigation";

import { readSessionToken } from "@/lib/server-api";
import { verifySessionToken, type SessionUser } from "@/lib/session-token";
import { ROLE_HOME, type Role } from "@/lib/types/auth";

export { verifySessionToken, type SessionUser };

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
