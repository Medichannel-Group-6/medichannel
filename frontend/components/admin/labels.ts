import type { AuditAction } from "@/lib/types/admin";
import type { Role } from "@/lib/types/auth";

export const ROLE_LABELS: Record<Role, string> = {
  CUSTOMER: "Patient",
  DOCTOR: "Doctor",
  MANAGER: "Manager",
  ADMIN: "Admin",
};

export const ACTION_LABELS: Record<AuditAction, string> = {
  LOGIN_SUCCESS: "Signed in",
  LOGIN_FAILED: "Failed sign-in",
  ACCOUNT_LOCKED: "Account locked",
  PASSWORD_CHANGED: "Password changed",
  USER_REGISTERED: "Patient registered",
  USER_CREATED: "Staff account created",
  USER_ACTIVATED: "Account activated",
  USER_DEACTIVATED: "Account deactivated",
  PASSWORD_RESET: "Password reset",
  SESSION_CANCELLED: "Session cancelled",
  CONSULTATION_OPENED: "Consultation opened",
};

export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback;
}
