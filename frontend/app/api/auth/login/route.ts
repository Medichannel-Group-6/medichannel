import { NextResponse } from "next/server";

import { backendBaseUrl, errorResponse, setSessionCookie } from "@/lib/server-api";
import type { BackendLoginResponse, LoginResponse } from "@/lib/types/auth";

// The only place the session cookie is set. The token never reaches browser JavaScript:
// the response body carries the user only.
export async function POST(request: Request) {
  const path = "/api/auth/login";
  let backend: Response;
  try {
    backend = await fetch(`${backendBaseUrl()}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: await request.text(),
      cache: "no-store",
    });
  } catch {
    return errorResponse(502, "BACKEND_UNAVAILABLE", "The service is not available right now. Please try again.", path);
  }

  if (!backend.ok) {
    // Pass Spring's error through as is (one general message for every login failure).
    return new NextResponse(await backend.text(), {
      status: backend.status,
      headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }

  const { token, expiresAt, user } = (await backend.json()) as BackendLoginResponse;
  const maxAge = (new Date(expiresAt).getTime() - Date.now()) / 1000;
  const response = NextResponse.json<LoginResponse>({ user }, { headers: { "Cache-Control": "no-store" } });
  setSessionCookie(response, token, maxAge);
  return response;
}
