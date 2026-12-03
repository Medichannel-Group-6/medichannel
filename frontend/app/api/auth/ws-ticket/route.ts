import { NextResponse } from "next/server";

import { backendBaseUrl, errorResponse, readSessionToken } from "@/lib/server-api";

// The browser cannot read the session cookie, so it asks here for a 60-second ticket and sends
// that in the STOMP CONNECT header instead.
export async function POST() {
  const path = "/api/auth/ws-ticket";
  const token = await readSessionToken();
  if (!token) {
    return errorResponse(401, "UNAUTHENTICATED", "Please log in to continue.", path);
  }

  let backend: Response;
  try {
    backend = await fetch(`${backendBaseUrl()}/api/auth/ws-ticket`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });
  } catch {
    return errorResponse(502, "BACKEND_UNAVAILABLE", "The service is not available right now. Please try again.", path);
  }

  return new NextResponse(await backend.text(), {
    status: backend.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
