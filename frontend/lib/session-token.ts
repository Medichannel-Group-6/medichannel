// Verifies the session JWT with jose. No Next.js request APIs here, so proxy.ts and
// server components can both use it.
import { jwtVerify } from "jose";

import type { Role } from "@/lib/types/auth";

/** Name of the httpOnly cookie that holds the Spring JWT. */
export const SESSION_COOKIE = "mc_session";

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
