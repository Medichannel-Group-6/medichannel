import { NextResponse } from "next/server";

import { backendBaseUrl, clearSessionCookie, errorResponse, readSessionToken } from "@/lib/server-api";

export async function GET() {
  const path = "/api/auth/me";
  const token = await readSessionToken();
  if (!token) {
    return errorResponse(401, "UNAUTHENTICATED", "Please log in to continue.", path);
  }

  let backend: Response;
  try {
    backend = await fetch(`${backendBaseUrl()}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });
  } catch {
    return errorResponse(502, "BACKEND_UNAVAILABLE", "The service is not available right now. Please try again.", path);
  }

  const response = new NextResponse(await backend.text(), {
    status: backend.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
  // An expired or rejected token is useless: drop the cookie so the user is cleanly logged out.
  if (backend.status === 401) clearSessionCookie(response);
  return response;
}
