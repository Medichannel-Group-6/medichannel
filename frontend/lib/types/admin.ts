import type { Role } from "@/lib/types/auth";

/** Stable list shape returned by every paginated endpoint. `page` is zero-based. */
export type PageResponse<T> = {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

export type StaffRole = "DOCTOR" | "MANAGER";

/** GET /api/admin/users rows. No medical data. */
export type AdminUser = {
  id: number;
  email: string;
  role: Role;
  displayName: string | null;
  active: boolean;
  locked: boolean;
  mustChangePassword: boolean;
  lastLoginAt: string | null;
  createdAt: string;
};

export type CreateStaffRequest = {
  email: string;
  displayName: string;
  role: StaffRole;
};

/** The temporary password is shown once and never stored in the browser. */
export type CreateStaffResponse = {
  user: AdminUser;
  temporaryPassword: string;
};

export type TemporaryPasswordResponse = {
  temporaryPassword: string;
};

export const AUDIT_ACTIONS = [
  "LOGIN_SUCCESS",
  "LOGIN_FAILED",
  "ACCOUNT_LOCKED",
  "PASSWORD_CHANGED",
  "USER_REGISTERED",
  "USER_CREATED",
  "USER_ACTIVATED",
  "USER_DEACTIVATED",
  "PASSWORD_RESET",
  "SESSION_CANCELLED",
  "CONSULTATION_OPENED",
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export type AuditLogEntry = {
  id: number;
  actorUserId: number | null;
  actorRole: Role | null;
  action: AuditAction;
  targetType: string | null;
  targetId: number | null;
  ipAddress: string | null;
  details: string | null;
  createdAt: string;
};

/** GET /api/admin/dashboard. Counts only. */
export type AdminDashboard = {
  usersByRole: Partial<Record<Role, number>>;
  activeCount: number;
  inactiveCount: number;
  lockedNow: number;
  loginsLast24h: number;
  failedLoginsLast24h: number;
};
