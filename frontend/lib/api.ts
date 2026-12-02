import type { ApiErrorBody, FieldErrorItem } from "@/lib/types/auth";

/**
 * Error thrown by api.* and serverApi. `message` is safe to show to the user: it comes from the
 * backend's error codes, never from a stack trace.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors: FieldErrorItem[];

  constructor(status: number, code: string, message: string, fieldErrors: FieldErrorItem[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }

  /** Field errors as { field: message }, ready for react-hook-form setError. */
  fieldErrorMap(): Record<string, string> {
    return Object.fromEntries(this.fieldErrors.map((item) => [item.field, item.message]));
  }
}

const NETWORK_MESSAGE = "We could not reach the server. Check your connection and try again.";
const GENERIC_MESSAGE = "Something went wrong. Please try again.";

/** Builds an ApiError from any failed response, whether or not it has the standard error body. */
export async function toApiError(response: Response): Promise<ApiError> {
  try {
    const body = (await response.json()) as Partial<ApiErrorBody>;
    return new ApiError(
      response.status,
      body.code ?? "UNKNOWN",
      body.message ?? GENERIC_MESSAGE,
      body.fieldErrors ?? [],
    );
  } catch {
    return new ApiError(response.status, "UNKNOWN", GENERIC_MESSAGE);
  }
}

function redirectTo(path: string) {
  if (typeof window === "undefined") return;
  const here = window.location.pathname;
  if (here === "/login" || here === path.split("?")[0]) return;
  window.location.assign(path);
}

/**
 * Browser-side calls to Spring go through the Next.js proxy (/api/proxy/...), which adds the
 * token from the httpOnly cookie. Client code never sees the token.
 */
async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/proxy${path.startsWith("/") ? path : `/${path}`}`, {
      method,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", NETWORK_MESSAGE);
  }

  if (response.ok) {
    if (response.status === 204) return undefined as T;
    const text = await response.text();
    return (text ? JSON.parse(text) : undefined) as T;
  }

  const error = await toApiError(response);
  if (response.status === 401 && typeof window !== "undefined") {
    const next = window.location.pathname + window.location.search;
    redirectTo(`/login?next=${encodeURIComponent(next)}`);
  } else if (response.status === 403 && error.code === "PASSWORD_CHANGE_REQUIRED") {
    redirectTo("/change-password");
  }
  throw error;
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  post: <T>(path: string, body?: unknown) => request<T>("POST", path, body),
  put: <T>(path: string, body?: unknown) => request<T>("PUT", path, body),
  patch: <T>(path: string, body?: unknown) => request<T>("PATCH", path, body),
  del: <T>(path: string) => request<T>("DELETE", path),
};
