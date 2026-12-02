// Server-only module (route handlers, server components). Never import it from a client component.
import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

import { ApiError, toApiError } from "@/lib/api";

/** httpOnly cookie that holds the Spring JWT (section 12). */
export const SESSION_COOKIE = "mc_session";

/** httpOnly: JavaScript cannot read it. secure in production: HTTPS only. lax: not sent on cross-site POSTs. */
export function setSessionCookie(response: NextResponse, token: string, maxAgeSeconds: number) {
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Math.max(0, Math.floor(maxAgeSeconds)),
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export function backendBaseUrl(): string {
  const base = process.env.API_BASE_URL;
  if (!base) throw new Error("API_BASE_URL is not set");
  return base.replace(/\/+$/, "");
}

export async function readSessionToken(): Promise<string | undefined> {
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value;
}

/** Section 11 error body for errors raised by the Next.js layer itself. */
export function errorResponse(status: number, code: string, message: string, path: string): Response {
  return Response.json(
    {
      timestamp: new Date().toISOString(),
      status,
      error: status === 401 ? "Unauthorized" : status === 502 ? "Bad Gateway" : "Error",
      code,
      message,
      path,
      fieldErrors: [],
    },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

type ServerApiInit = RequestInit & {
  /**
   * false skips reading the session cookie. Use it for public data, so the call can sit inside
   * a 'use cache' function (cached functions cannot read cookies).
   */
  auth?: boolean;
};

/**
 * Calls Spring from server components: API_BASE_URL + "/api" + path, with the session token.
 * Throws ApiError on any non-2xx response; the caller decides whether to redirect or show it.
 */
export async function serverApi<T>(path: string, init: ServerApiInit = {}): Promise<T> {
  const { auth = true, headers, ...rest } = init;
  const outgoing = new Headers(headers);
  outgoing.set("Accept", "application/json");
  if (rest.body !== undefined && !outgoing.has("Content-Type")) {
    outgoing.set("Content-Type", "application/json");
  }
  if (auth) {
    const token = await readSessionToken();
    if (token) outgoing.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${backendBaseUrl()}/api${path.startsWith("/") ? path : `/${path}`}`, {
      ...rest,
      headers: outgoing,
    });
  } catch {
    throw new ApiError(502, "BACKEND_UNAVAILABLE", "The service is not available right now. Please try again.");
  }

  if (!response.ok) throw await toApiError(response);
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}
