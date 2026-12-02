export type Role = "CUSTOMER" | "DOCTOR" | "MANAGER" | "ADMIN";

/** GET /api/auth/me and the `user` part of a login. displayName is the patient's name for customers. */
export type AuthUser = {
  id: number;
  role: Role;
  displayName: string | null;
  mustChangePassword: boolean;
};

/** What the Next.js login route returns to the browser. The token stays in the httpOnly cookie. */
export type LoginResponse = {
  user: AuthUser;
};

/** What Spring returns to the login route handler (server-side only). */
export type BackendLoginResponse = {
  token: string;
  expiresAt: string;
  user: AuthUser;
};

export type WsTicketResponse = {
  ticket: string;
  expiresInSeconds: number;
};

export type FieldErrorItem = {
  field: string;
  message: string;
};

/** The error body every API endpoint returns (PROJECT_KNOWLEDGE section 11). */
export type ApiErrorBody = {
  timestamp: string;
  status: number;
  error: string;
  code: string;
  message: string;
  path: string;
  fieldErrors: FieldErrorItem[];
};

/** Landing page after login for each role (section 15). */
export const ROLE_HOME: Record<Role, string> = {
  CUSTOMER: "/patient",
  DOCTOR: "/doctor",
  MANAGER: "/manager",
  ADMIN: "/admin",
};
