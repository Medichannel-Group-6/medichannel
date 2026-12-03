import { NextResponse, type NextRequest } from "next/server";

import { backendBaseUrl, clearSessionCookie, errorResponse, readSessionToken } from "@/lib/server-api";

type Context = { params: Promise<{ path: string[] }> };

/**
 * Browser -> /api/proxy/<path> -> Spring /api/<path>, adding "Authorization: Bearer <token>"
 * from the httpOnly cookie. Only the status, body, Content-Type and Cache-Control come back;
 * Spring's other headers (Set-Cookie included) are never forwarded.
 */
async function forward(request: NextRequest, context: Context): Promise<Response> {
  const { path } = await context.params;
  const here = request.nextUrl.pathname;
  if (path.some((segment) => segment === "." || segment === "..")) {
    return errorResponse(400, "BAD_REQUEST", "The request could not be read.", here);
  }

  const target = `${backendBaseUrl()}/api/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`;
  const headers = new Headers({ Accept: "application/json" });
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("Content-Type", contentType);
  const token = await readSessionToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const hasBody = request.method !== "GET" && request.method !== "HEAD";
  let backend: Response;
  try {
    backend = await fetch(target, {
      method: request.method,
      headers,
      body: hasBody ? await request.arrayBuffer() : undefined,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    return errorResponse(502, "BACKEND_UNAVAILABLE", "The service is not available right now. Please try again.", here);
  }

  const outHeaders = new Headers({ "Cache-Control": backend.headers.get("cache-control") ?? "no-store" });
  const backendType = backend.headers.get("content-type");
  if (backendType) outHeaders.set("Content-Type", backendType);

  const noBody = backend.status === 204 || backend.status === 304 || request.method === "HEAD";
  const response = new NextResponse(noBody ? null : await backend.arrayBuffer(), {
    status: backend.status,
    headers: outHeaders,
  });
  if (backend.status === 401 && token) clearSessionCookie(response);
  return response;
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const PATCH = forward;
export const DELETE = forward;
